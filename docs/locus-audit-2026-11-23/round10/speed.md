# Locus speed: why it is slow, the rules for the rebuild, and how they are tested

Round 10, 2026-11-24. Cole: "everything needs to be super, super fast, like instant almost." Earlier: the current Locus froze his computer.

How to read this: [M] = measured today (file sizes on disk, gzip level 6, `curl` against locus.go-mobius-digital.com). [C] = read from the code path, with file and line. [NM] = not measured: API response times and payload sizes need a signed in session, so the audit script in section 3 measures them. Nothing here is a guess presented as a number.

Short version: Locus loads **4.78 MB of JavaScript and 0.60 MB of CSS on every open, for every page, before it draws anything**, then waits on two calls in a row, then fires about 14 more, and keeps nothing between visits. The rebuild fixes this with five habits: a tiny shell, a saved copy of every page painted at once, one call per page that never waits on Meta or Triple Whale, code loaded per page, and no code that watches the whole document.

---

## 0. What was measured

### 0.1 Every script and stylesheet `profit/index.html` loads [M]

`index.html` itself is 1,158,571 bytes (355,146 gzip, 13,052 lines). Inside it: **956,261 bytes of inline JavaScript** and **167,630 bytes of inline CSS**.

| File | Bytes | Gzip | How it loads |
|---|---:|---:|---|
| `v2.js` | 496,108 | 150,108 | sync, blocks parsing |
| `callscreen.js` | 232,849 | 64,497 | sync, blocks parsing |
| `brand.js` | 220,243 | 63,974 | sync, blocks parsing |
| `studio.js` | 211,422 | 61,689 | sync, blocks parsing |
| `amb.js` | 202,450 | 58,688 | sync, blocks parsing |
| `v2.css` | 186,811 | 39,269 | blocking stylesheet |
| `desk.js` | 170,622 | 51,247 | sync, blocks parsing |
| `supply.js` | 144,646 | 43,374 | sync, blocks parsing |
| `social.js` | 142,291 | 38,866 | sync, blocks parsing |
| `meta.js` | 126,211 | 40,004 | sync, blocks parsing |
| `calendar.js` | 110,394 | 30,029 | sync, blocks parsing |
| `lx.css` | 106,477 | 22,691 | blocking stylesheet |
| `prodsheet.js` | 105,863 | 29,370 | sync, blocks parsing |
| `trybe.js` | 104,216 | 28,551 | sync, blocks parsing |
| `production.js` | 95,667 | 26,750 | sync, blocks parsing |
| `buyer.js` | 93,777 | 27,582 | sync, blocks parsing |
| `socialweek.js` | 92,420 | 24,721 | sync, blocks parsing |
| `calc.js` | 87,643 | 24,644 | sync, blocks parsing |
| `season.js` | 81,719 | 24,452 | sync, blocks parsing |
| `tasks.js` | 71,142 | 19,402 | sync, blocks parsing |
| `actions.js` | 68,120 | 19,934 | sync, blocks parsing |
| `v4.js` | 57,870 | 18,290 | sync, blocks parsing |
| `newclient.js` | 55,018 | 16,115 | sync, blocks parsing |
| `calls.js` | 54,025 | 16,304 | sync, blocks parsing |
| `launch.js` | 52,513 | 13,556 | sync, blocks parsing |
| `bfplan.js` | 49,479 | 13,565 | sync, blocks parsing |
| `review-ui.js` | 47,079 | 14,140 | sync, blocks parsing |
| `leaks.js` | 45,266 | 13,678 | sync, blocks parsing |
| `agency.js` | 44,554 | 12,613 | sync, blocks parsing |
| `share.js` | 44,412 | 15,034 | sync, blocks parsing |
| `/ask/ask-ui.js` | 39,257 | 12,919 | sync, blocks parsing |
| `/mobius.css` | 39,184 | 11,920 | blocking stylesheet |
| `phone.css` | 38,190 | 10,437 | blocking stylesheet |
| `strategist.js` | 34,097 | 9,710 | sync, blocks parsing |
| `../onboard/questions.js` | 33,538 | 11,077 | sync, blocks parsing |
| `askextra.js` | 31,385 | 8,920 | sync, blocks parsing |
| `requests.js` | 29,999 | 8,869 | sync, blocks parsing |
| `mywork.js` | 27,384 | 8,516 | sync, blocks parsing |
| `phone.js` | 26,223 | 8,067 | defer |
| `nudge.js` | 26,001 | 8,766 | sync, blocks parsing |
| `make.js` | 25,127 | 8,247 | sync, blocks parsing |
| `/sheet.js` | 23,538 | 8,191 | sync, blocks parsing |
| `clients.js` | 23,071 | 7,833 | sync, blocks parsing |
| `lx.js` | 22,248 | 7,782 | sync, blocks parsing |
| `command.js` | 21,356 | 7,495 | sync, blocks parsing |
| `expenses.js` | 21,331 | 7,401 | sync, blocks parsing |
| `../logo/kit.css` | 21,099 | 6,729 | blocking stylesheet |
| `supply.css` | 20,724 | 4,849 | blocking stylesheet |
| `icons.js` | 17,631 | 6,193 | sync, blocks parsing |
| `polish.js` | 15,506 | 5,744 | defer |
| `mobius-loader.js` | 14,100 | 5,685 | sync, blocks parsing |
| `/ask/ask.css` | 13,263 | 3,605 | blocking stylesheet |
| `hero.js` | 12,765 | 4,741 | sync, blocks parsing |
| `inspo.js` | 12,592 | 4,936 | sync, blocks parsing |
| `sop.js` | 11,947 | 4,791 | sync, blocks parsing |
| `realfit.js` | 10,259 | 3,844 | sync, blocks parsing |
| `/sheet.css` | 8,449 | 3,274 | blocking stylesheet |
| `survey.js` | 8,350 | 3,164 | sync, blocks parsing |
| `hq.js` | 7,733 | 3,143 | sync, blocks parsing |
| `sitereviews.js` | 7,471 | 2,990 | sync, blocks parsing |
| `todo.js` | 6,897 | 2,840 | sync, blocks parsing |
| `accent.js` | 3,778 | 1,799 | sync, blocks parsing |
| `helper.js` | 2,376 | 1,184 | sync, blocks parsing |
| **55 script files** | **3,823,979** | **1,136,024** | 2 deferred, the rest sync |
| **8 stylesheets** | **434,197** | **102,774** | all blocking |


Totals [M]:

| | Raw | Gzip (over the wire) |
|---|---:|---:|
| JavaScript in files (55) | 3,823,979 | 1,136,024 |
| JavaScript inline in index.html | 956,261 | inside the 355 KB page |
| **All JavaScript parsed on every open** | **4,780,240** | |
| CSS in files (8) + inline | 601,827 | |
| **Everything (page + 63 files)** | **5,403,695** | **1,593,944** |

- **On demand: nothing of Locus's own code.** Only 4 things load later: three.js r128 from cdnjs for the spinner (`mobius-loader.js:13,28`), the Google sign-in script (`index.html:3106`), an export library (`share.js:234`) and one in `amb.js:2228`.
- 53 of 55 scripts are plain `<script src>`: each one stops the page until it is downloaded, parsed and run. 2 are `defer` (`polish.js`, `phone.js`).
- 64 requests before first paint (page + 55 scripts + 8 stylesheets), plus Google Fonts CSS for 3 families and 12 faces (`index.html:29`), which blocks drawing.
- The 8 largest script files are 48% of the script file weight: `v2.js` 496 KB, `callscreen.js` 233 KB, `brand.js` 220 KB, `studio.js` 211 KB, `amb.js` 202 KB, `desk.js` 171 KB, `supply.js` 145 KB, `social.js` 142 KB. Someone opening Home loads the meeting screen, Studio, the creator editor and Supply.

### 0.2 Hosting and caching [M] [C]

- **GitHub Pages**, published by `.github/workflows/publish-locus.yml`. There is no `_headers` file and no way to set one. Every file, including `v2.js?v=88`, comes back `Cache-Control: max-age=600`, no `immutable` [M]. After 10 minutes the browser re-checks all 64 files.
- Measured from here: `/profit/` 355,360 bytes gzip, first byte 0.31 s. `v2.js` 149,808 bytes gzip, 0.25 s.
- **Service worker** (`profit/sw.js`): opening Locus is network first (`sw.js:28-41`), so the 355 KB page is downloaded again on every open. Files are served from its cache at once, but it **also re-downloads every one of them behind every load** (`sw.js:44-50`), even though each carries `?v=`. It caches no data at all (`sw.js:3-4`, by design).
- **Workers**: `mobius-profit` has no cron and no KV (`profit/worker/wrangler.toml`). `mobius-account-health` has 3 crons and no KV. Both run on workers.dev, where the Cache API does nothing (`profit/worker/src/memo.js:2`). The only server cache is a `Map` in the worker's memory: 90 s for `/api/overview` (`worker.js:2161`), 20 s for the buyer list (`hub.js:35`), 3 min for the agency answer (`hub.js:107`), 60 s for a live Triple Whale day (`account-health/worker/src/worker.js:10071-10076`). A fresh worker instance starts empty, and any write clears the lot (`memo.js:17`).
- API answers carry **no `Cache-Control` and no ETag** (`profit/worker/src/worker.js:92-94`).
- Most numbers already come from D1 tables the account-health worker syncs nightly and hourly. That is the good news: the snapshot pattern in section 2 is a small step, not a rewrite.

### 0.3 Calls the home screen fires [C]

Team login, Agency view, Home = Morning (`show()` sends `overview` to `morning`, `index.html:5803`).

| When | Calls | Where |
|---|---|---|
| In a row, before anything real is drawn | `/api/me`, then `/api/overview` | `index.html:2733`, `2736` |
| Then at once, the board waits for all of them | `/api/hub/kept`, `/api/hub/command`, `/api/command/work`, `/api/hub/today?act=all`, and inside `ovTodayLoad`: `/api/briefs`, `/api/reports`, `/api/brand/tests-overview`, `/api/brand/overview` | `v4.js:317-323`, `index.html:6889-6893` |
| Side jobs on every `show()` | `/api/hub/moved`, `/api/me/prefs` (the nudge), Social brands, Supply brands, the season tab, the to do list | `nudge.js:266-270`, `index.html:5884-5885`, `5359`, `v4.js:360` |

**About 16 calls, 2 of them in a row, to draw Home.** One brand's Morning is the same shape: 2 in a row, then 6 at once with 4 more inside (`v4.js:91-98`).

Slow by design:

- `/api/overview` builds **every brand** before boot can continue: daily series from the 1st of the month, the compare period, the channel split, goals and plan, per brand (`worker.js:2187-2244`). On the Today preset it adds one live Triple Whale call per brand through a second worker (`worker.js:2211-2214`, `563-576`).
- `/api/hub/today?act=all` builds the full buyer list for every brand (`hub.js:110`). `/api/hub/kept` asks for it again (`hub.js:728`), shared only if the two land within 20 s on the same worker instance.
- `/api/hub/command` runs 6 grouped D1 queries plus the whole 14 day verdict per brand (`hub.js:1479-1490`).
- `/api/hub/live` (the "Today" chip) is one live Triple Whale call per brand (`hub.js:115-122`).
- Ad covers: `/api/ad-creatives` goes to Meta live for covers it has not stored, at most 10 per call, so the page asks in eights, three calls side by side (`v2.js:599-611`).

### 0.4 Images [C]

Better than expected. Covers are shrunk to 600 px WebP, kept in R2 and served `immutable` for a year (`account-health/worker/src/creative.js:44-52`, `64`), and the Creative gallery loads them only near the screen in pages of 24 (`v2.js:1889-1891`, `1987`). Two gaps: one width (600) for every use, including 40 px table cells, and a fallback to Meta's full size image when no cover is stored (`v2.js:608`: `x.thumb || x.image || x.cover`).

---

## 1. Why Locus is slow today: the top 8, biggest first

**1. Every open parses and runs 4.78 MB of JavaScript before drawing anything.** `index.html:2286-2463` (53 blocking script tags) plus the inline script from `index.html:2466` to the end. Nothing is split by page. On a laptop this is seconds of a frozen tab on its own, on every reload, and it is the same for a client who only reads one page.

**2. Nothing is kept between visits, so every open and every reload is cold end to end.** The browser side cache is a `Map` that lives 90 seconds, dies on reload and is emptied by any save (`index.html:2616-2627`). The worker side is a per instance `Map` of 20 to 180 seconds (`memo.js:13-33`, `hub.js:35`, `107`). No KV, no saved copy in the browser, no cache headers on answers (`worker.js:92`). Locus never has "the last copy" to show while it refreshes.

**3. Boot waits on two calls in a row, and the second one builds every brand.** `/api/me` then `/api/overview` (`index.html:2733-2736`), and the menu, the picker and the page all wait on it. `/api/overview` does the per brand work in `worker.js:2187-2244`. The comment at `worker.js:2153` records the symptom: "switching takes several seconds".

**4. Home needs about 16 calls and draws only when the slowest in each group lands.** `v4.js:317-323` waits for five answers with `Promise.all` before it paints the board, and one of those five is itself four calls (`index.html:6889-6893`). The heaviest are the all brands buyer list and the agency answer (`hub.js:110`, `1469-1490`). No single endpoint gives a page what it needs.

**5. Code that watches the whole document re-runs after every repaint. This is the most likely cause of the freeze.** There are 15 `MutationObserver`s. Six watch the whole page or all of `#main`: `helper.js:25` (whole document, walks every added node), `launch.js:588` (whole document), `phone.js:209` (whole body, with attributes), `polish.js:198-203`, `share.js:178`, and `index.html:6189` (no delay at all, a `querySelectorAll` on every change). There are 1,034 `innerHTML =` in the front end, and each one wakes all of them. The polish pass then, for every table, reads its width and writes a class, one after the other in a loop (`polish.js:122-126`, `135-138`), which forces the browser to lay the page out again per table. Several of these passes add nodes themselves (icons, chips, labels), which wakes the others again. [C]: the loop is read from the code, not profiled; the freeze test in section 3 is what proves it gone.

**6. Pages are rebuilt whole, with no limit on rows.** `show()` redraws the page and the tab rows from strings (`index.html:5792`, `5891-5894`). The Change Log asks for 2,000 rows and draws what matches (`meta.js:542`, `741`). Tables are not virtualised anywhere. Every cached answer is deep copied for each reader (`structuredClone`, `index.html:2623`, `2626`), which on a large answer is a pause of its own.

**7. The loading animation is a film and a 3D engine.** `index.html:2291` plays an intro video (580 KB to 1.07 MB, up to 3.6 s, at most once per 10 minutes) on top of the app while the 4.78 MB is still parsing. The small "working" spinner loads three.js (about 600 KB) from a CDN and runs a WebGL scene on every frame, copied into a 2D canvas per spinner (`mobius-loader.js:13`, `39`, `71-81`). A spinner shown because the page is busy makes the page busier.

**8. Hosting and the service worker add work on every open.** 64 requests, a 10 minute cache life with no `immutable` on GitHub Pages [M], the 355 KB page re-downloaded every open (`sw.js:28-41`), every file re-downloaded behind every load (`sw.js:44-50`), and three font families fetched through a blocking stylesheet (`index.html:29`).

Also true, smaller: 8 `backdrop-filter` rules and 13 endless CSS animations in the stylesheets [M]; the War Room re-pulls everything every 5 minutes on a timer (`desk.js:950`, `1260`; frozen, stays until Dec 1); `callscreen.js:563` ticks every second while a meeting is open.

---

## 2. The speed rules for the rebuild

Every rule has a number and a check. A page that fails stays a stub that opens the old page, same as the six checks in the game plan.

### 2.1 The budget

| # | What | Budget |
|---|---|---|
| B1 | Shell JavaScript (router, kit, menu, sign in check), everything loaded before the first page | **150 KB raw, 50 KB gzip** |
| B2 | Shell CSS | 60 KB raw |
| B3 | One page's own JavaScript | 60 KB raw, 20 KB gzip |
| B4 | First screen, repeat visit (saved copy on this computer) | **content on screen in 1.0 s; aim for 0.3 s** |
| B5 | First screen, first ever visit | 2.5 s, with a skeleton until then |
| B6 | Moving between pages | **painted from the saved copy in 100 ms**; fresh numbers in within 2 s |
| B7 | API calls before first paint | **0 on a repeat visit, at most 3 on a first visit** |
| B8 | API calls per page | 1 batched call (2 allowed when a page has a slow extra such as a chart drill) |
| B9 | A page endpoint | answers in 300 ms (75th percentile), at most 100 KB gzip, never calls Meta, Triple Whale, Google or Klaviyo |
| B10 | Main thread | no task over 100 ms, total blocking time under 150 ms on load, a click answers in 100 ms |
| B11 | DOM | at most 1,500 nodes on a page, at most 60 table rows in the DOM |
| B12 | A thumbnail | at most 30 KB, never wider than 2x the size it is shown at |
| B13 | A button | shows its new state within 50 ms |
| B14 | Memory | under 60 MB of JS heap after opening 10 pages in a row |

The game plan's audit check 3 says "under 2 seconds, cached". This replaces it with B4 and B6: 1 second for the first screen, 100 ms between pages.

### 2.2 The rules

**R1. A tiny shell that is its own page.** The v5 shell must not live inside `profit/index.html`: with the flag on it would still parse the 4.78 MB first, and B1 could never pass. `profit/v5/index.html` is a small document of its own. `profit/index.html` gets three lines at the very top of `<head>` (before line 29): if `pf_v5` is on, go to `v5/` with the same query and hash. Flag off, those three lines do nothing and old Locus is unchanged. Old pages that v5 still opens (the War Room, Suggestions, the meeting) open in the old page as they are, by its old `?open=` link, so the frozen files are loaded only when someone actually goes there. This differs from `round6/steps.md` section 3.1, which puts the shell inside `index.html`; the plan needs this one change to meet the budget.

**R2. Paint from the last saved copy, then refresh behind.** Every page read goes through one kit function, `kit.load(pageId, brand, range)`. It hands back the saved copy from IndexedDB at once (with its "as of" time), fetches the fresh one behind, and repaints only the parts that changed. A page never shows a spinner when a saved copy exists. Each saved copy is stamped with brand, dates and the signed in user, and is wiped on sign out, so one login never sees another's numbers.

**R3. No page waits on Meta or Triple Whale.** Page endpoints read D1 only. Anything that today is worked out live per brand (the buyer list, the agency answer, yesterday's verdicts, today so far) is written to a snapshot table by the worker and read from there. Each snapshot carries `as_of`; the page shows "as of 9:14" as a source chip. A Refresh button is the only thing allowed to trigger a live read, and it does not block the page.

**R4. One batched endpoint per page.** `GET /api/v5/page/<id>?act=&from=&to=` returns everything that page draws, already shaped for it, with `ETag` and `Cache-Control: private, no-cache` so an unchanged page costs a 304 with no body. `/api/me`, the brand list and the menu ride along in one `/api/v5/boot`, also saved, so the menu and picker draw before any network.

**R5. Code split per page, fetched on hover.** `v5/manifest.js` maps page id to module. The shell `import()`s a page module when its menu item is hovered, focused or touched (and its data, through `kit.load`), so the click finds both already there. Nothing else is loaded up front.

**R6. Long tables are virtualised.** One kit table. Over 100 rows it draws only the rows on screen plus a small buffer (at most 60 in the DOM). Sorting and filtering work on the data, not the DOM. No table library, about 150 lines in the kit.

**R7. Thumbnails by width.** A new worker route, `/thumb/<ad>.<sig>.webp?w=96|240|600`, resizes the stored cover with the Images binding, stores each width in R2, and serves it `immutable`. Every `<img>` has `width`, `height`, `loading="lazy"` and `decoding="async"`. Never a raw Meta or Shopify image URL in a list.

**R8. Skeletons only on the first ever visit.** With a saved copy: real content at once, and a quiet "updating" dot. Without one: a skeleton shaped like the page. Never a blank page, never a full page spinner, no intro film in v5, and the spinner is CSS (no three.js, no WebGL).

**R9. Optimistic buttons.** Done, Skip, Approve, pause, budget: the UI changes on the click, the write goes behind, and a failure puts it back with one line saying why. A write updates the saved copy of the pages it touches; it does not clear every cache (today any save empties all of them, `index.html:2621`).

**R10. No polling. Events.** No `setInterval` and no repeating `setTimeout` in `profit/v5/`. A page refreshes on: opening it, the tab coming back into view when its copy is older than 5 minutes, the person's own write, and a `BroadcastChannel` message from another Locus tab. Countdown clocks are CSS or one `requestAnimationFrame` owned by the kit that stops when the tab is hidden.

**R11. No code that watches the whole document.** No `MutationObserver` on `document`, `body` or the page root. Components wire their own events when they are drawn; lists use one delegated listener. Reading layout (`getBoundingClientRect`, `offsetWidth`, `scrollWidth`) inside a loop that also writes is banned: read everything first, then write.

**R12. Repaint parts, not pages.** A refresh that changes three numbers updates three text nodes. `innerHTML` is for the first draw of a section only.

**R13. A service worker for the shell.** The v5 shell (its page, shell JS, shell CSS, 2 font files, icons) is precached and served cache first, with the new version fetched behind and applied on the next open. Files with a version in the URL are served from cache and never re-fetched. One version number in the manifest, bumped on every merge (already the plan, `round6/steps.md` section 4).

**R14. Fonts.** Two `woff2` files, self hosted, preloaded, `font-display: swap`. No Google Fonts stylesheet in v5.

**R15. Effects that cost frames stay off lists.** No `backdrop-filter` on anything that scrolls, no endless animation outside the one spinner, animate only `transform` and `opacity`.

---

## 3. How each rule is tested automatically

One script, `profit/v5/scripts/speed-check.mjs`, run on every merge into `v5/build` and once more in the final audit (stage 6). It prints one row per page per check and exits non zero on any fail. Three parts. The script is not written yet; this is its spec.

**Part A, static (no browser, runs in seconds, runs in CI on every push):**

| Rule | Check | Fail when |
|---|---|---|
| B1, B2, R1 | Sum the files `profit/v5/index.html` loads before the first page | JS over 150,000 bytes raw or 50,000 gzip; CSS over 60,000 |
| B3, R5 | Size of each file under `profit/v5/pages/`; every page is reached only through `import()` in the manifest | Any page over 60,000 raw; any page file in a `<script>` tag |
| R1 | `profit/v5/index.html` and the shell reference none of the 55 old script files | Any match |
| R10 | Search `profit/v5/` for `setInterval(` and for a `setTimeout` that calls its own function | Any match outside `kit.js`'s one clock |
| R11 | Search for `MutationObserver` | Any `observe(document`, `observe(document.body`, `observe(document.documentElement` or the page root |
| R8, R14 | Search for `three`, `mobius-loader mode="load"`, `fonts.googleapis.com` | Any match in `profit/v5/` |
| R15 | Search `profit/v5/*.css` for `backdrop-filter` and `infinite` | More than the one spinner rule |
| R3, B9 | Search the new worker route files for `graph.facebook.com`, `triplewhale`, `googleads`, `klaviyo`, `twDay(`, `meta(` | Any match in a `page/` route file |
| R4 | Each page module calls `kit.load` and no other `fetch(` or `api(` for reads | More than 2 read calls in a page module |
| R7 | `<img` without `width`, `height` and `loading`; image URLs not under `/thumb/` or `/cover/` in list templates | Any match |
| Flag off | `profit/index.html` loads nothing under `v5/` except the three line check | Any other reference |

**Part B, in a real browser (Playwright, Chromium, signed in with a test team login and a test client login, CPU slowed 4x to stand in for a busy laptop, against the live site with `?v5=1`):**

For every page in the manifest, for Dartee (most data) and VetriPaws (no sales source), three runs, worst of three counts:

| Rule | Measured how | Fail when |
|---|---|---|
| B5, R8 | Fresh profile. Largest Contentful Paint. Screenshot at 100 ms. | Over 2.5 s, or the 100 ms screenshot is blank (no skeleton) |
| B4, B7, R2, R13 | Second open, same profile. LCP, and the count of API requests that finished before LCP. | LCP over 1.0 s, or any API request before first paint |
| B7 | First open: API requests before LCP | More than 3 |
| R13 | Second open with the network switched off | The shell and the last page do not draw |
| B6, R5 | From Home, hover each menu item 150 ms, click, time to the page's main heading and first number | Over 100 ms |
| B8, R4 | Count API requests per page open | More than 2 |
| B10, R11, R12 | `PerformanceObserver` for `longtask` across load, a page switch, a sort and a filter | Any task over 100 ms; blocking time over 150 ms |
| B11, R6 | `document.querySelectorAll('*').length` and `tbody tr` count, on the page with the most rows (the Change Log at 90 days, Meta ads at 90 days) | Over 1,500 nodes or over 60 rows |
| B12, R7 | Every image request: transfer size, and natural width against shown width | Over 30 KB, or natural width over 2x shown |
| B13, R9 | Click Done on a test row with the API delayed 3 s by the test | Row not changed within 50 ms; row not put back when the API is made to fail |
| R10 | Leave each page open 90 s, count requests after the first 5 s | Any request |
| B14 | Open 10 pages in a row, then `performance.memory.usedJSHeapSize` | Over 60 MB |
| The freeze test | Open every page in the menu one after another, twice, on the 4x slowed CPU | Any task over 500 ms, or the run takes over 60 s |

Part B also runs once against old Locus (flag off) before the flip, to record the "before" numbers next to the "after". Those are the [NM] figures above.

**Part C, the worker (plain `fetch` with the test tokens, 10 calls per endpoint):**

| Rule | Check | Fail when |
|---|---|---|
| B9 | Time and gzip size of every `/api/v5/page/<id>` for Dartee, VetriPaws and Agency view | 75th percentile over 300 ms, or over 100 KB gzip |
| R4 | Second call with `If-None-Match` | Not a 304 |
| R3 | Every answer has `as_of`; the cold call (first after deploy) is timed too | Missing `as_of`; cold call over 1.5 s |
| Client safety | Each endpoint with the client token for another brand | Anything but a refusal |

Output: `docs/locus-audit-2026-11-23/round10/speed-results.json` plus one table, pass or fail per page, which fills row 3 of the final audit table.

---

## 4. What can be done this week

Nothing below edits `desk.js`, `buyer.js`, either `season.js`, `standing.js`, `standingimg.js`, `buyerlist.js`, `metawrite.js`, or any cron. Frozen files are loaded later or not at all; they are never changed.

**With stage 2 (the shell), by whoever owns the shell files:**

1. `profit/v5/index.html` as its own small page, and the three line flag check at the top of `profit/index.html` (R1). This is the single biggest win and it costs nothing in the old code.
2. `kit.load` with the IndexedDB saved copy and refresh behind (R2). No worker change: it works today on the existing routes, so every stage 3 page gets "paint at once" from day one.
3. Per page `import()` with fetch on hover (R5), the kit table with virtualising (R6), the CSS spinner and first visit skeletons (R8), optimistic button helper (R9), `BroadcastChannel` and tab focus refresh (R10), self hosted fonts (R14).
4. `profit/sw.js`: precache the v5 shell and serve it cache first; stop re-downloading files that carry `?v=` (a small change at `sw.js:44-50`, which also takes 63 background requests off every open of old Locus). Bump `VERSION`.
5. `speed-check.mjs` part A in CI from the first shell commit, so no page package can merge over budget.

**With stage 4 (the one worker deploy, new files only):**

6. `/api/v5/boot` and `/api/v5/page/<id>` in new files: D1 reads only, `ETag`, one call per page (R4).
7. Snapshots without a cron: a new table `p_v5_snap (key, json, as_of)`. A page endpoint answers from the row at once and, when it is older than 5 minutes, rebuilds it after the response with `ctx.waitUntil`. This is the same pattern `refreshIfStale` already uses (`profit/worker/src/worker.js:1677`, `2246`). The slow builders (buyer list, agency answer, verdicts) are called from the new file, not edited. From Dec 1 the rebuild moves onto the existing hourly cron so even the first open of the day is warm (stage 8).
8. `/thumb/<ad>.<sig>.webp?w=` in a new file (R7), using the `IMAGES` and `MEDIA` bindings that are already there.

**Needs Cole's yes, one line each:**

9. No intro film in the new Locus (it plays over the load; R8).
10. Tighten audit check 3 from "under 2 seconds" to B4 and B6.
11. The shell as its own page (R1) instead of inside `index.html` as `round6/steps.md` has it.

**Not this week (touches live code or DNS):**

- Loading the 53 old scripts on demand inside old Locus, removing the whole document observers, the War Room's 5 minute timers: after Dec 1, stage 8.
- Moving the static site off GitHub Pages to get real cache headers: the service worker covers the gap; revisit with the DNS move plan.

Risks: the saved copy must never cross logins (keyed by user, wiped on sign out, tested with the client token); a stale number must always show its "as of" time; `kit.load` on today's routes will still be slow on a first visit until item 6 ships, which is why first visit has its own budget (B5).
