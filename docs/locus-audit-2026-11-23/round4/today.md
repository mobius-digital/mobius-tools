# Round 4: what exists in Locus today (meetings, one-off pages, War Room)

Date: 2026-11-24. Read only. Nothing was edited, posted or changed anywhere except this file.
Paths are from the repo root. "Verified" = read in the code at that line in this worktree (HEAD 1ab8c863, 2 commits behind origin/main; none of the files below differ from main). "Not verified" = said by a memory note or an earlier audit, not re-checked here. Nothing here was checked on the live site or in a browser.

## The three answers

1. **Meetings exist and are deep, but they are a long scroll of every other page.** One runner (`profit/callscreen.js`, 1,997 lines) draws four meetings. Fireflies does not feed the screen during a meeting. It reads the recording afterwards and puts tasks in a separate approve list that nobody is clearing.
2. **One-off pages are already built on the back end, and work.** A Claude-built HTML page can be published to a brand on a stable public link, replaced in place, listed and turned off. What is missing is any screen in Locus: there is no list, no upload button, no delete. All of that can be added in the front end alone because the routes already exist.
3. **The War Room is the most finished of the three**, but the screen text is out of step with the rules Cole set on Nov 24, and the newest ladder code is on a branch that is not in main. That second point is the real risk before Thursday.

---

## 1) Meetings

### What exists (verified)

| Piece | File | What it is |
|---|---|---|
| Meetings page | `profit/calls.js` (547 lines) | Launcher (4 cards), "Waiting on your OK" (Fireflies reads to approve), History. Blocks at calls.js:482 to 499 per `docs/locus-audit-2026-11-23/clients-meetings.md` section 1b (not re-read line by line here) |
| Meeting runner | `profit/callscreen.js` (loaded as `callscreen.js?v=17`, index.html:2426) | Step pills, sticky bottom bar, Present mode, autosave |
| Runner engine | `account-health/worker/src/callscreen.js` (683 lines) | Builds the screen payload, saves state, Finish |
| Fireflies reader | `account-health/worker/src/meetings.js` (587 lines) | Webhook + hourly poll, Sonnet reads the transcript, approve step |
| Auto finish | `account-health/worker/src/callnudge.js` (99 lines) | Finishes a quiet screen from noon, DMs Cole (audit, not re-read) |

### Weekly team meeting ("Monday meeting"), block by block (verified)

Steps: `mondaySteps()` callscreen.js:746. Scoreboard, then one step per brand, then Agency, then Finish. Brand order is hard coded for 9 brands in `ORDER2` (callscreen.js:790).

1. **Scoreboard** (`scoreboard2`, callscreen.js:1288): one table row per brand. Sales, spend, MER (and MER without lead ads), on goal / close / under pill, strategist plan posted or not, open items. Data: the weekly report read (`b.read`), Triple Whale.
2. **Per brand** (`mondayBrand2`, callscreen.js:1264 to 1286), eight numbered parts:
   - 1 Last week: tiles, the store funnel (GA4 sessions to purchase against the week before, `funnelHtml` callscreen.js:863), what we changed.
   - 2 Meta, 3 Google, 4 Amazon, 5 Email: each shows results against goal, its campaigns, its own funnel, its plan. Shown only when the channel had spend or revenue (the `has()` check, line 1268). Sales are Triple Whale, spend is the platform (line 1224 caption).
   - 6 Trybe (creator videos), only for brands with creators.
   - 7 Being made: the Production board, plus "Dates coming up" (its own 3 week calendar grid drawn in this file, `comingPart` callscreen.js:1255 to 1262, data from account-health `/api/calendar?...&lite=1`, line 822).
   - 8 Typed in the meeting: Tasks, What we need from the client, What we owe the client, Moves for the media buyer.
3. **Agency**: agency to-dos typed as sentences (callscreen.js:1306).
4. **Finish**: sends typed items through the same `confirm` a Fireflies call uses (account-health callscreen.js:421, header lines 20 to 23).

### Weekly client meeting, block by block (verified)

Default layout `CLIENT3` (callscreen.js:1337) = one scrolling page plus Finish. The page is `clientPage()` callscreen.js:1340 to 1364, with a jump bar of 8 sections:

1. Your news: one big text box typed while the client talks.
2. Last week: store tiles (Triple Whale, against the week before), "Your store funnel" (GA4), a customers block.
3. Ads: the same Meta, Google and Email blocks as the Monday meeting.
4. What we changed: Change Log rows that carry a `client_why` note (line 1346), up to 12.
5. This week: the plan the team approved Monday plus "This week" lines from the weekly report.
6. Being made: the Production board.
7. Requests: "What we need from you" and "What we are sending you", both typed.
8. Coming up: the same home-drawn 3 week calendar.

An older stepped layout (`CLIENT_STEPS`, callscreen.js:1327) is still one click away and has a second home-drawn calendar (`calendarGrid`, callscreen.js:1458, five weeks). `CLIENT2` (line 1332) is defined and never used.

The other two kinds: Creative kickoff (`kickStep` callscreen.js:1548) and Creator meeting (`creatorSteps` callscreen.js:1487: What's new, What sold, Waiting on a decision, What we want, Questions, One ask).

### How Fireflies comes in (verified in code, counts not re-verified)

- It does **not** show inside the meeting screen. The only mention in the screen is a comment: nothing is typed on the "This week" slide because "Fireflies writes the notes and Cole approves them after the call" (callscreen.js:1436).
- After the call, `meetings.js` reads the recording and makes a card under Meetings > "Waiting on your OK". If the same call was also typed on a screen, the Fireflies read returns only what was said and not typed (account-health callscreen.js:23 and :600).
- Approving sends team items to Tasks, briefs to Asana, client lines to the weekly report, client asks to Requests (audit section 1d, meetings.js:373 to 424; not re-read here).
- Not verified today (from the Nov 23 audit's live read): 4 Fireflies calls approved in 60 days, 7 waiting, 25 of the last 30 call screens never finished.

### What is missing or weak

- The memory note says "a 4 step funnel". The code today draws the funnel as joined cards with a drop-off column (CSS rounds 2, 5, 6 at callscreen.js:274, 391, 395). The step count per funnel was not counted here. Not verified as 4.
- Three home-drawn calendars in one file (`comingPart`, `calendarGrid`, and the CSS for both) instead of the Locus Calendar component. Verified.
- The Monday brand step is nearly every other page reloaded (ad account, funnel, email, production, calendar). It is a 10 minute step that scrolls like a report. No "what changed since last Monday" summary on top.
- No transcript, recap or decisions inside the screen, during or after. The recap lives on a different page behind an approve step.
- A client login sees none of it (audit section 2, not re-verified).
- Brand order is hard coded (callscreen.js:790). A new brand lands at the end.

---

## 2) One-off pages for a brand

### What exists (verified)

**Client report pages**, built 2026-11-19.

- Table `p_client_page`: token, slug, title, acts (brand ids), html, created_by, updated_at, revoked, views, last_view (`profit/worker/src/clientpage.js:27 to 39`).
- Routes (clientpage.js:10 to 14, mounted at `profit/worker/src/worker.js:2079` public and `:2862` admin):
  - `POST /api/client-page {slug, title, acts, html}`: publish. Same slug again **replaces the page and keeps the link** (clientpage.js:107 to 111). It also turns a revoked page back on (`revoked = 0`, line 110).
  - `GET /api/client-pages?act=`: the list, all or one brand, with views and last view (clientpage.js:83 to 87).
  - `POST /api/client-page/revoke {token or slug}`: turns the link off (clientpage.js:89 to 93).
  - `GET /api/client-page/:token`: public, no login, counts a view, rate limited 60 a minute per IP (clientpage.js:63 to 75).
- Viewer `profit/r.html` (80 lines): a slim "Locus by Mobius Digital" bar with the brand name, then the page unchanged inside a sandboxed iframe. Scripts, charts, downloads and popups work; the page cannot reach the Locus session (r.html:72). Link form: `https://locus.go-mobius-digital.com/profit/r.html?t=<token>` (clientpage.js:24).
- Limits: 1.8 MB per page (clientpage.js:23, 105). One page can belong to several brands. No expiry.
- Push tools: `profit/scripts/push-client-page.mjs` (15 lines, needs a `LOCUS_TOKEN`), or the Locus MCP `locus_post /api/client-page` (the routes are in the MCP allow list, `account-health/worker/src/routes.js`, verified by grep).
- Sources are kept out of git: `profit/client-reports/` is in `.gitignore:22`. The folder does not exist in this worktree.

**Who can open:** anyone with the link (the token is the only key). Publish, list and revoke are Mobius admin only, never a client login (clientpage.js:77 to 80).

**Already used** (memory note `client-report-pages.md`, not verified live): Synergy growth plan, VetriPaws product pages, Bonk Black Friday for Floyd, I&G BF photos, Bonk BF creatives, six creator Hook Books.

### Other share links that exist (verified)

| Link | What it is | Where listed |
|---|---|---|
| `s.html?t=` snapshot | A card or page frozen from an Export menu, 7 days / 30 days / never (`profit/share.js:488 to 519`, worker `snapshot.js`) | Agency settings > Shared links (`share.js:523 to 546`, index.html:3705): What, Brand, Made by, Made, Views, State, Copy / Open / Turn off |
| `?season=<token>` | The client season plan and Black Friday ads block (`profit/season.js:746`, index.html:2719) | Not listed anywhere; a button copies it |
| Your ads page | Every ad for the brand, no money (`/api/your-ads-link`, index.html:4751) | Not listed; a button copies it |
| `share.html?s=` | A saved Scenario | Scenarios tab |

There is no "Documents" page in Locus (0 matches in `profit/index.html`).

### What is missing for Cole's ask (verified by absence)

- **No screen at all.** No file in `profit/*.js` or `index.html` calls `/api/client-pages` or `/api/client-page` (grep). The Shared links table lists only snapshots (`/api/snapshots`, share.js:525). So today Cole cannot see his pages in Locus; only Claude can list them.
- **No upload or replace button.** Publishing is Claude or a script.
- **No delete.** Only "turn off". A turned-off page still holds its HTML in the table, and pushing the same slug brings it back.
- **No per-brand home.** Nothing on a brand's pages links to its one-off pages.
- No audience label (client vs creators), no thumbnail, no "who opened it" beyond a count.

### Simplest process today (works now, no build)

1. Cole asks Claude for the page. Claude builds one self-contained HTML file (images inline or loaded from public links, under 1.8 MB).
2. Claude shows it to Cole as an artifact for review.
3. On Cole's yes, Claude publishes: `locus_post /api/client-page {slug, title, acts: [brand id], html}`. The reply carries the link.
4. Cole sends the link. To change the page, Claude pushes the same slug: same link, new content.
5. To see the list: `locus_get /api/client-pages?act=<brand>`. To turn one off: `locus_post /api/client-page/revoke {slug}`.

### What a front-end-only build would add (no worker deploy)

A "Pages" list (inside Agency settings > Shared links, and on the brand) that calls the three existing routes: title, brand, updated, views, last opened, Copy link, Open, Turn off, and "Replace" (a file picker that posts the HTML to the existing publish route with the same slug). All three routes already accept a Locus admin session. True delete and a client-or-creator label need a worker change.

---

## 3) Black Friday War Room

### Where it is (verified)

- Screen: `profit/desk.js` (1,525 lines, loaded as `desk.js?v=45`, index.html:2449), not `profit/season.js`. Rail item "Black Friday" (index.html:2344) with pages War Room (`warlive`), The Plan (`warplan`), Offers and dates (index.html:5279). Router `DR()` index.html:6121.
- Plan and live data: profit worker `GET /api/season/war` (`profit/worker/src/season.js`), with `&live=1` for today (desk.js:357).
- Check-in engine: `account-health/worker/src/standing.js` (416 lines), DM `standingdm.js` (246), picture `standingimg.js` (111).
- Goals and KPIs: `STAND_BRANDS` at `profit/worker/src/season.js:490 to 493`. Lucky $150K, Dartee $78K, Bonk $130K, Grunk $51K (KPI 3.0x), Yak $25K, VetriPaws $4.5K; KPI 2.5x for the rest.
- The DM link `?open=warlive&act=all&standing=<slot>&brand=<act>` opens that check-in (index.html:2693).

### All brands view: "the Scoreboard" (`roomBoard` desk.js:1107, `drawStanding` desk.js:1176)

1. **Strip**: War Room / The Plan switch, Refresh (desk.js:1110).
2. **Where we stand** (`sbHero` desk.js:1133): one big number, weekend sales of the combined weekend goal and the percent; one stacked bar, a color per brand; MER against "2.50x KPI"; total ad spend; next check-in time; a "Check now" button. Data: the stored check-in from `GET /api/standing` (Triple Whale for sales and spend).
3. **Needs your yes (N)** (`sbNeeds` desk.js:1142): one card per brand with a suggested move. Brand, a chip (Raise 50% / Raise 25% / Cut 25%), the reason, "$X to $Y/day", an Approve button. First tap arms it ("Tap again to change Meta"), second tap writes (desk.js:1194 to 1204) through `POST /api/standing/approve`, with an Undo toast. Approved rows show who and the change.
4. **Every brand** tiles (`sbTile` desk.js:1163) with a legend (desk.js:1153): name and call chip; weekend sales of goal with a bar; a MER gauge (`sbGauge` desk.js:1154: dot = MER so far, ring = last 6 hours, line = KPI, green / yellow / red); a new-customer line; the reason; the sale campaign's daily budget; room under Meta's daily limit.
5. **Brand opened** (`sbDetail` desk.js:1209, data `GET /api/standing/brand`): what runs now and next, scheduled switches, "today alone" on the ladder; then each ad set of the sale campaign with share of spend, spend, sales, ROAS, first-click sales, own budget / min / cap, a set call; then its ads with Cut / Waiting / Keep chips and opener / closer tags; a folded tail of ads Meta barely spent on; a link to Ads Manager. Numbers are the last 3 synced days, Triple Whale last click (desk.js:1214).
6. **Client-run brands** (I&G): one grey sentence (`roNote` desk.js:1122).
7. **Footer** explaining sources (desk.js:1114).
8. Auto refresh every 5 minutes (desk.js:1260).

### One brand view (`liveBody` desk.js:805 to 836)

1. Strip: switch, steps done, brand and sale dates, "as of" time, Refresh, TV mode (desk.js:387 to 397).
2. The brand's Scoreboard tile and its sale campaign, opened (`callCard` desk.js:1081).
3. "Dry run" note when today is not a sale day (desk.js:819).
4. Six tiles (desk.js:820 to 827): Revenue today with percent of plan by now, Heading for, Orders and AOV, MER today, Ad spend, Last 3 hours with what the ladder says. Triple Whale live.
5. "The sale so far" bar (desk.js:828).
6. **Today, hour by hour** (`paceChart` desk.js:837): revenue so far as a line, the plan as a dashed line, each hour as a faint bar, hover per hour.
7. **The desk** (`deskBox` desk.js:858): "The ladder says", and three typed check-in slots a day (8am, 4pm, midnight).
8. Spend by channel bars with a "should be here by now" tick (`chanBox` desk.js:886).
9. "What to do now": an AI paragraph from account-health `/api/read` (`warRead` desk.js:919), and a "right now" card (`fillNow`).
10. A stock line is built and then thrown away (`void stock`, desk.js:829 to 830). Dead.

### The 3 hour DM and the ladder (verified in this branch)

- Hours: 9am, 12, 3pm, 6pm, 9pm and 11pm Central (`STAND_HOURS`, standing.js:31), Nov 23 to Dec 4 (`STAND_DAYS`, standing.js:29). DM goes to Cole only (standing.js header).
- Ladder in main (`standCall`, profit `season.js:497 to 502`): decides on **new-customer MER** against the brand's break-even (1.4x raise 50%, 1.2x raise 25%, hold, under cut 25%).
- Nothing changes in Meta until Approve (standing.js header, lines 9 to 11). Meta daily limits are hard coded (`KNOWN_LIMITS`, standing.js:32).

### The important finding: main is not what Cole decided on Nov 24

- Memory `war-room-standing.md` says the final rule (Cole, Nov 24) is: decide on **whole-store return** against the 2.5x goal, check-ins every **6 hours**, and a "Send to client" DM after a budget change, and that both workers were deployed.
- That code is on branch `claude/mer-raise-strategy-3387a0` (commits 5f01f502, 52455278, 738051b9). It is **not in origin/main** and has **no pull request** (`gh pr list` returned none). It changes `account-health/worker/src/standing.js`, `account-health/worker/src/worker.js`, `profit/worker/src/season.js` and `slack-router/worker/src/worker.js`. Verified with git.
- Whether the live workers are running that branch: not verified (memory only).
- The branch does **not** touch `profit/desk.js`. So the screen still says things the new rule no longer does.

### What is weak visually (judgement, from the code)

1. **The words are stale.** Footer says "every 3 hours (9am to 9pm and 11pm CT)" (desk.js:1114). The tile says new-customer MER is "What decides the call" (desk.js:1161). The page purpose says "Every 3 hours" (index.html:3337). If the live rule is whole-store and 6 hours, the screen is explaining the wrong rule.
2. **The hero KPI is hard coded to 2.50x** for all brands together (desk.js:1140) while Grunk is 3.0x.
3. **The hero stacked bar is drawn against the combined goal**, so small brands (VetriPaws $4.5K of $439K) are a sliver. It shows who is big, not who is behind.
4. **Six brand colors with no meaning** (`SCOL` desk.js:1097), next to green / yellow / red that do mean something. Two color systems on one tile.
5. **The tile carries about 9 facts** (sales, goal, percent, MER so far, MER 6h, KPI, new-customer line, reason, budget, limit room). The one thing Cole needs, the call, is a small chip in the corner.
6. **The gauge needs a legend to read** (dot, ring, line). A legend row of 7 items sits above the tiles (desk.js:1153).
7. **No trend on the all-brands view.** The hour by hour chart only exists one brand at a time. Nothing shows "pace against last year" or "today against yesterday" across brands.
8. **The brand detail is rows of text** with numbers joined by dots (desk.js:1225, 1228). No thumbnails of the ads, though ad thumbnails exist elsewhere in Locus.
9. **The one-brand page is long**: tile, campaign detail, six tiles, bar, chart, desk, channels, AI read. Two different ladders appear (weekend call and "today alone").
10. **The typed desk slots (8am, 4pm, midnight) do not match the DM hours.**

### How deploys work (verified in `.github/workflows/`)

- **Workers** (`deploy-workers.yml`): runs on a push to main **only when a file under `*/worker/**` changed**, and deploys only the worker folders that changed. So the brief's "every push to main deploys the worker" is not what the file says: a push that touches only `profit/desk.js` or `profit/index.html` deploys no worker.
- **Front end** (`publish-locus.yml`): runs on **every** push to main and republishes the whole tree to `locus.go-mobius-digital.com` (GitHub Pages on `mobius-digital/locus`). The same tree is also served at tools.go-mobius-digital.com by this repo's own Pages (stated in the workflow comment; the Pages setting itself is not verified).
- Scripts are cache-busted by hand: `desk.js?v=45` (index.html:2449). A desk.js change needs the number bumped in index.html or browsers keep the old file. The service worker serves cached app files first and refreshes behind (`profit/sw.js:3 to 9`). index.html is cached about 10 minutes by Pages (memory, not verified).

So a front-end-only path exists: change `profit/desk.js` (and its `?v=` in `profit/index.html`), merge to main, the worker workflow does not run.

### What could change before Thu Nov 26, front end only

Low risk (text and CSS in desk.js, no data shape change):
- Fix the stale words: 3 hours to 6 hours, "what decides the call" moved to the whole-store number, purpose line in index.html.
- Use each brand's own KPI in the hero, or drop the combined KPI.
- Make the call the biggest thing on a tile; fold the new-customer line and limit room into hover.
- One color system: brand color only in the hero bar, status colors everywhere else.
- Remove the dead stock line.

Medium risk (new drawing, same data):
- Hero as per-brand "percent of own goal" bars instead of one stacked bar. Data is already in the check-in (`b.so_far.sales`, `b.goal`).
- Ad thumbnails in the brand detail, if `/api/standing/brand` returns ad ids (not verified).

Needs a worker change, so not before Thursday without care:
- A pace line for every brand on the all-brands view, last year comparison, anything the check-in payload does not carry.

### The risk

1. **Worker revert.** If the live workers run the unmerged ladder branch, the next push to main that touches anything under `account-health/worker/` or `profit/worker/` redeploys main's older ladder (new-customer MER, 3 hours) over it, in the middle of Black Friday week. A front-end-only push does not trigger this. The safe order is: merge the ladder branch to main first, then do the screen.
2. **The screen and the DM disagree.** Until desk.js is updated, the War Room explains a rule the DM no longer uses.
3. **No test of Approve on a real sale day.** Approve writes to Meta on the second tap. Any change near `drawStanding` (desk.js:1176 to 1207) must leave the two-tap flow and the `data-ws` buttons alone.
4. **Cache.** Forgetting the `?v=` bump means some people see the old screen for a while.
5. **Thursday is two days out.** Text and CSS fixes are safe. A redraw of the tiles should be mocked and shown to Cole first, and shipped only if there is a quiet hour to check it on the live page.

---

## Not verified

- Anything on the live site: no page was opened, no route was called.
- Which code the live workers are running (main or the ladder branch).
- The Fireflies and call-screen counts (from the Nov 23 audit's live read).
- "4 step funnel": the funnel exists; the step count was not counted.
- That the Meetings page line numbers in the Nov 23 audit (calls.js) are still exact; the files have not changed since, but they were not re-read.
- What a client login can see of meetings and pages (code says admin only for pages; no client login was opened).
- That `/api/standing/brand` returns ad ids usable for thumbnails.
- GitHub Pages settings for tools.go-mobius-digital.com and the 10 minute index.html cache.
- The list of pages already published (memory note only).
