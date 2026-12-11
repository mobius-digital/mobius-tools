# v6 preview

v6 is the next version of the agency app, built beside v5 (`../v5/`, the live app this Black Friday weekend). It is a
read only preview: it reads the live workers with GET and never writes. The product name lives in `config.js`
(`APP_NAME`) and nowhere else, so a rename is one line.

What is in it today: the foundation (one metrics layer, the goal resolver, the call engine wrapper, the clock, the
sources and attribution models, read only data access), the kit (every component the pages will use), the shell
(rail, top bar, phone tab bar), and two pages: `#/data` (every number as a plain table with its source, window and
as-of) and `#/design` (the visual sheet: every token and component on sample data). Every other menu line opens the
shared workshop placeholder.

## Run it

Any static server from `profit/` (v6 reads `../v5/engine-paths.js`):

```
cd profit
python -m http.server 8768 --bind 127.0.0.1
```

- Sample world, no API calls (fonts still come from Google Fonts): `http://127.0.0.1:8768/v6/?sample=1`
- As the team or a client: `?sample=1&as=team`, `?sample=1&as=client`
- The proof table: `?sample=1#/data`. The visual sheet: `?sample=1#/design`
- Design sheet flags (kept in the address when you switch): `&theme=dark`, `&w=390`, `&motion=reduced`
- Real mode reads the session v5 stored (same origin, the shared session keys). The team, the owner and every client
  login open v6 (2026-12-07); a client on setup goes to v5 Get started, any other role on to v5.
- See as client (profile menu, owner only in real mode, `seeas.js`): pick a client login of the brand on screen; this
  tab then reads as that login (`POST /api/clients/preview`, kept in sessionStorage), so the server's client rules
  apply, and `write.js` sends nothing. The bar over every page goes back. The sample world keeps the plain flag.

## Tests

Plain node 20+, no DOM, no network, from `profit/v6`:

```
for f in tests/[a-z]*.mjs; do node "$f"; done
```

| Test | Proves |
|---|---|
| `metrics.mjs` | every metric has source, window and as-of (or a state); spend is never Triple Whale; platform rows sum to ad spend; MER is sales over spend; the attribution picker moves ROAS and not spend; Meta ROAS uses sales campaigns only; the real `/api/brands` connection objects; a day absent from rows is pending; lead campaigns split by `obj`; `model=platform` is sent; ad set names read from the adset object |
| `goals.mjs` | sale, platform, brand, month, none, in that order; month goals only for the current month, "full month" on Month to date; a window that only ends in the sale gets no sale goal; break-even only from the sale hold line |
| `calls.mjs` | buyer list mapping, expiry, hands off, the three hard rules, one count, the mixed call; real AI rows (`kind: 'ai'`), AI-changed rows, decided rows, `minoff`; the War Room activities read sends `from=` only |
| `modes.mjs` | defaults per role, the client per brand override, filtering |
| `window.mjs` | every preset in a Central and a Pacific brand, late at night, on the 1st, across a clock change |
| `readonly.mjs` | `read()` refuses a method or a body; only `data.js`, `engine.js` and `write.js` open the network; `WRITES` is exactly the reviewed list; a name off it is refused before any request; writes never go to the engine |
| `write.mjs` | the write door: JSON body, token header, sample mode sends nothing, the error shape, the read cache reset after a success |
| `uploadparts.mjs` | big files in parts (`uploadparts.js` + `write.js` prod.upload over 20 MB): 10 MB equal parts under R2's 10,000 part limit, four at a time, a dropped or 5xx part retried three times, a 4xx not, cancel and failure abort the upload on the worker, the bytes land whole as the same file row, and the card pop-up's bar, percent, MB and Cancel upload |
| `flicker.mjs` | one navigation builds the frame and draws the page once; a newer answer behind (`lx:fresh`) swaps the page in place with no skeleton, no blank and no new frame; a burst folds into at most two redraws; a failed load behind leaves the page as it is; overlapping loads (two page loads, or an update then a page load) never leave the skeleton up; a fresh answer waits while someone types in the page; a page module that failed to import shows an error and is imported again next time |
| `boot.mjs` | one 401 on a data read asks the session and signs out only on a 401 from `/api/me` (one check per burst); session keys changed in another tab swap in place (signin, same, swap, gate, keep), no reload of a drawn app; an older own key is dropped and `/api/me` asked once more in place |
| `meetings.mjs` | Meetings: step order from the server, the op shapes the worker takes, two people typing keep both lines, the Finish preview, a client call draws no team-only keys, writes only through `write.js` names, Finish always `v6: true`, sample mode sends nothing; Past meetings (list, read only call, Pull tasks sends `meetings.pull` then one `meetings.keep`), `clockState`, `pager`, the 767px phone styles |
| `kit.mjs` | the address state (breakdown, compare, panel) round trips; compare windows; tile layouts move, resize, add, remove and save per person and brand; saved table views; the totals check; chart scale helpers |
| `theme.mjs` | the theme pick resolves and saves per person; small text tokens pass 4.5:1 on every surface in light and dark; every source has its own color and none is the app orange |
| `tests-card.mjs` | Tests (Creative > Tests, Email / SMS > Tests): the one verdict engine (`pages/testcard/verdict.js`: two-proportion test at about 90%, money per gated on its rate or a minimum count, a leader needs 3 sales, cost per sale lower is better, how many more would settle it), the wait window (2x goal cost per sale and 3 days), Running / Ready to read / Read with the read day, the sample world's named tests and the in-memory name / read / stop flow through `write.js`, test targets, both pages on the shared card with team-only controls |
| `public.mjs` | sample world only, no ids or keys, no dashes, the product name in `config.js` only |
| `layer.mjs` | Meta sales campaign spend by day, the ads list state, the last year table compare, the running MER, the sample world by window, the bullet scale, the running estimate, the week compare |
| `admedia.mjs` | video ads play in place: play mark and poster, the source order (ad url, `/api/ad-video`, `/api/ad-original`), fall through, "Video could not load", stills untouched, Enter and Space |
| `ask.mjs` | the Ask panel: the `ask.send` body (last 4 turns, runId, screen), a 200 `{ error }` is an error card, a proposal sends nothing until Apply (one `ask.apply { id }`, No thanks `cancel: true`, a second tap refused), `ask.send` keeps the read cache and `ask.apply` empties it, no Apply for a client or viewer, Open the page links, `lx:ask`, sample mode sends nothing, the folder sends only its two names, the shell button |
| `basics.mjs` | Cole's Dec 1 broken basics: a window of today alone reads the Meta campaign list and What works from yesterday (`window.js adRowsWindow`), Google tables have roomy rows, a table name's hover tip only when cut off, source logos never clipped, the Ask button's orange, Creators with no Trybe |
| `home.mjs` | Home's sums (now in `metrics.js`); sample store sales today equal the hourly sum |
| `creators.mjs` | Creators: the line only behind the `creatorProgram` switch (exactly `true`) and only for the team and owner, refused by address when off; exact `trybe.review` bodies for approve, changes and reject, a missing note or bad id refused before any write; a 200 answer with `{ error }` throws; after a review or Refresh both reads are new; a brand with no key never asks for the review; the ladder; the video link read new and tried once more; See as client cannot write; no creator pay drawn; writes only through `write.js` names, no `innerHTML` |
| `reportpanel.mjs` | the Reports team panel: one named write per button, Approve and send refuses an empty read, a sent report has no enabled control that changes it, no panel and no report-read request for a client or See as client, the scope warn line |
| `email.mjs` | Email and SMS: the two counts (Triple Whale lead, Klaviyo second) are never added and the gap is shown; share is `cur.email / cur.revenue`, no revenue is no number; the flows and campaigns split falls back to Klaviyo's daily read and says so; the flows table ignores the dates (Klaviyo's last 90 days); no Klaviyo key is "not connected" and a Klaviyo error keeps the Triple Whale tiles; the line sits after Store with three tabs for every role; the folder has no write, no `load()`, no `innerHTML` |
| `reportpublic.mjs` | the client's report page (`report.html`, `pages/reports/public.js`): a whitelist renderer, no team field reaches it, no compare when `previous` is null, the scope label, the preview bar, the same numbers as Reports, bad token, no banned imports |
| `saleday.mjs` | Sale day (`pages/sale-day`): day 3 of 5, before and after; the day table (Gap = actual minus goal, the total gap counts finished days only, future days goal only); the scoreboard's Today MER is `storeMer` for today; an earlier day's or expired check-in is dropped; a client has no check-in row and never reads `/api/standing`; the worker's live day only on the brand's own today; no sale without a set sale, phase or plan; under 10 orders the short window says "Too few orders yet"; after the sale the day table leads; the sample world adds up; no `load`, no write import, no `innerHTML` |
| `settings.mjs` | Brand settings: a goal saved on the page is the goal `goalFor`, Home, Ads and the Meta call read in the same tab; exact `brand.save` and `rules.save` bodies (changed keys only); hands off keeps every other goals key and refuses on a failed fresh read; the cost list read fresh, 61 lines refused; owner, team and client rights; the four Shopify states with missing scopes; writes only through `write.js` names |
| `money.mjs` | Agency > Money: the economics read always sends `month`; the totals row is the rows plus AI not tied to a client and adds up; a margin that cannot be worked out is a dash, no team cost reads "Needs team cost" (never 100%); the Ledger down is a state, never $0; no billing read carries `sub`; a teammate, a client and See as client get the owner state with zero reads; the sample world in `pages/money/sample.js` only; no `innerHTML`; no `load()` |
| `settings-cache.mjs` | Brand settings with a fake IndexedDB: after a save the next plain read, a reload included, shows what was saved (Home's Meta goal, the Meta call, the cost list, hands off, the store source) |
| `library.mjs` | Creative > Library: the count row, the filters as the exact server query, `inspo.save` and `inspo.note` bodies, a 200 answer with `{ error }` throws the server's words, a fresh read after a save, `already` adds no second tile, no Add and no note edit for a client or See as client, the 400 and 200 cap lines, a reference with no picture shows its site and title, every write a name on the list, no `innerHTML` |
| `production.mjs` | Creative > Production: a Ready card loads into Meta through prep, preview and create and lands in Live only on the worker's answer; a partial load stays in Ready; a 200 answer with `{ error }` throws the server's words; Load waits for a Check of the same body, 12 ads at most, a held ad cannot be ticked; counts read the server's `late` and `needs_client`; no write and no owner names on the client side; every write is a name on the list |
| `whatworks.mjs` | Creative > What works: goal state per ad (Meeting, Under, Too early under 3 days or under 2x goal spent; lead ads none) and the three spend shares adding to 100%; fading is CTR down 20%+ with frequency up, under 14 days of rows never fading; group rows add to 1, Untagged last, under 30 sales small sample; tiles show a dash with no ads and a failed read is an error; the model goes to the read (one request shared with `metrics.ads`), the platform model relabels the source line; at most 12 `ad-days` reads, one id each, 3 at a time; no `load`, no write import, no `innerHTML` |
| `fatigue.mjs` | What works, new look, the fatigue watch list: every ad at $50+ watched (never under the floor), an unread or failed ad never counted fading or not, Refresh never Cut (above goal or the main ad of a working ad set: keep it running), sort by spend or CTR drop, 50 ads a read through `/api/hub/ad-days-each` 2 at a time with progress, a 404 falls back to one ad-days read per ad, the sample world |
| `roles.mjs` | the one rights check `session.js can()`: a view only teammate (`/api/me` access `viewer`), a client, See as client and a client preview press nothing, the owner only for `'owner'`; every page check (Ads, Approvals, Ask, Production, Creators, Brand settings) agrees with it; Brand settings gives a client Goals and Costs only; See as client in real mode is the owner's `clients.preview`, the flag only in the sample world; a refused address leaves the bar |
| `edit.mjs` | Ads > Meta by hand (`pages/ads/edit-model.js`, `edit.js`): the exact `meta.check` (dry: true) and `meta.write` bodies (client_why, expect, big over 50%); no why, no check, no Meta id or a zero budget refused before any write; Meta's words on a refusal (the campaign minimum one said plainly); the turn-on guard; owner and team only (never a client, See as client, a viewer, a hands off brand); the budget holder (campaign budget or ad set, lifetime said); campaign minimums count paused sets; a cut under today's spend; the Past buyers caps and their writes in Undo; the goal read with the ad set first; the house rule warnings; the row moving and Undo putting it back; the sample world sends nothing |
| `metagoogle-v7.mjs` | Ads > Meta and Ads > Google tops in the new look (`pages/ads/top-v7.js`): the headline tiles of Home and Store > Sales print the same numbers as the old look's tiles (the same items go in, no sparklines), the spend and sales chart (spend columns, sales line, the previous period dashed, sales at goal ROAS dashed, one shared tooltip) comes before the tables, empty values read as `emptyWord`, `adCreatives` asks again 10 to a call for every ad the first answer left without a cover (the worker fills 10 new covers per call, so every range fills, not only Last 7 days), and the old look unchanged |
| `v7tables.mjs` | Ads campaign tables in the new look (`pages/ads/v7-model.js`, `v7-table.js`, `v7-write.js`, `rowpanel.js`): numbers only in v7 rows (no bars, ticks or sparklines; the old look keeps its own), the goal read as the words under or over, the switch and the inline daily budget only for someone who may write, Enter checks and Escape cancels, over 50% comes back big for a confirm, the `meta.check` then `meta.write` bodies (client_why, expect, big) and the `google.check` then `google.write` bodies on the existing `/api/google/write` route, Undo, the sample world sends nothing |
| `channels.mjs` | Ads > All channels in the new look only (`metrics.js allChannels`, `channelRowsFrom`, `pages/ads/channels.js`): paid rows carry the platform's spend, CPM, CPC and own count beside Triple Whale's credit, unpaid rows (Klaviyo, Attentive, Shop app, organic) come from `/api/hub/sources` on Last click only, the total is the sum of the rows with ratios from the sums, a missing read is a dash with a why (never 0), the tab is first in the new look and the old look keeps its four platform tabs |
| `adpop-v7.mjs` | The ad pop-out in the new look (`pages/ads/adpop-v7.js`, `adpop-v7-style.js`, detail.js `daysTabV7`): the On and Off stretches cover every day from launch (an off gap is a labeled Off stretch with its dates, the Change Log says why), the day chart rows (a missing day is Off, ROAS = sales / spend, orders as read) and a tooltip per day, the day table folded under Show the days, the ad set strip, every style behind `html[data-look="v7"] .adx-v7` with no cream, and the old look unchanged. Sample: `?sample=1&v7=1&adgap=1` and `&adtab=days` on a `panel=ad-` link |
| `orders.mjs` | Ads > Orders in the new look only (`metrics.js ordersPaths`, `orderPath`, `pages/ads/orders.js`): the newest orders with time, the order number, New customer or Returning, total and a logo per channel touched (the credited one ringed), search by number, channel and customer filters, Show more on a cursor, the side panel's click path oldest first (days before, campaign > ad set > ad, landing page, "Credited: <model>", the order line), no customer name, email or id anywhere (client view too), the old look unchanged, Snapchat and Pinterest as paid rows read through Triple Whale and "Other app" for an untemplated source |
| `attrbar.mjs` | the attribution line in the new look (`sources.js attrLineFor`, `shell.js drawAttr`): every page with credited numbers names its model in plain words, its window (Triple Whale lifetime, our own tracking 30 day click, a platform its own setting) and its data source with no read time (the Meta health line, Changes on Meta and the Email and SMS stamp drop theirs too), Change on a picker page and none on a fixed page (Channel overlap, Email and SMS); no line in the old look or on a page with no credited numbers (Amazon is spend only); every model's Best for / Use when / Window help; Meta's own count under the credited one only where the read carries it |
| `signin.mjs` | sign in on v6 (`pages/signin`): the session stored as v5 stores it, the address without one time tokens, one named write per button with the exact body, sample mode sends nothing, a client login opens here (setup goes to v5 Get started), a refused link prints the server's words |
| `clients-v7.mjs` | client logins on v6: let in, own brand only, the CLIENT_LINES menu plus Requests, a typed team page lands on Home with a note, the old app links, Data only, no team-only reads or buttons |
| `stamp.mjs` | `tools/stamp.mjs`, which the GitHub Pages publish runs on the published copy: every module gets a content stamp (`?v=`) through an import map in `index.html` and `report.html`, the entry, preloads and stylesheets carry the same stamp, the module graph closes, an import of a file missing from the copy and a page stamped twice are refused, the repo copy is never stamped |
| `globals-v7.mjs` | Cole's global rules in the new look, the old look unchanged: no "Read again", "Updated" or read time in a block on Library, Creators, Tracking, Google, TikTok and Amazon (kit `staleStamp`, ads `syncedItem`, `sourceLine`, the metric card, the phone date chip) and each page's read given to `setHead({ asOf, sources })` through the one rule in `heads.js` (stale past a shelf life, error on a failed read, pending when never read); Creators' Refresh asks Trybe once (a failed sync is the dot's error, never retried by itself); no "how to use this page" footer (Channel overlap, Creators); every kit pop-up, and every sheet that asks, has one ⋯ in its head (`kit/more.js`: Copy link, Download CSV, Copy as a picture) with the footer clutter hidden; Home's even grid (`kit/layout.js evenSpans`: every row fills), sizes kept as saved |
| `syntax.mjs` | every `.js` and `.mjs` file under v6 parses as an ES module (one child process, `vm.SourceTextModule` parses each file without running it; a plain `node --check file.js` lets a broken page through), so one stray quote can never turn a page into the placeholder again |
| `pacing.mjs` | Agency > All brands > Pacing (`metrics.js pacingFrom`, `pages/all-brands/pacing*.js`): finished days only (the 1st through yesterday in each brand's own time zone; the 1st reads nothing), the projection at the last 7 days' rate (Plan > Pace's monthPace from yesterday), % against the same days last year or last month, the buckets (exactly 10% behind is Within 10%), No benchmark (not synced, an error, no sales, online store against every channel), Not read (this month not all synced, an error, not connected), "all of February", most behind first, the store read skipped with breakdown off, the vs toggle reading only the benchmark, the Today then Pacing tabs, read only, the sample world uneven |
| `checkin.mjs` | the Buying check-in (Agency, owner, `pages/checkin`), step 2 page: the How much picker math and the over 50% rule, "Yes, all" never taking a suggestion, a thin CPA never colored, No data never fine, afternoon raises waiting (cuts still tappable, never under today's spend), the call strip, write lines and what a Yes sends, search and sort at 10+, the See why funnel and ads, the sample answering every read and write for 3 brands (Dartee's Dec 11 numbers), every write a write.js name, no innerHTML, no dashes, style.js layout only. The worker half is account-health `test-buyingcheckin.mjs` |

## The rules

1. Edit only inside `profit/v6/`.
2. Reads go through `data.js read()` (GET only). Writes go through `write.js write(name)`, a fixed list checked by
   `tests/readonly.mjs`. Settings save in this browser.
3. Public repo: sample world fixtures only (Northlake Golf and friends), emails at example.com.
4. Copy: American English, no em or en dashes, short marketer words, nouns for titles.
5. Only `metrics.js` works a number out. Every number carries its source, window and as-of.
6. Spend comes from the ad platform. Triple Whale is attribution only; where a spend figure is read through Triple
   Whale (Google on all brands, TikTok, Pinterest, Amazon ads) its source note says so.
7. A number that cannot be read shows its state, never a sample value.

## Files and owners

| Area | Files | Owner (what may change it) |
|---|---|---|
| Names, keys, workers | `config.js` | foundation |
| Network, saved copies, fixtures, settings | `data.js`, `engine.js`, `reads.js` | foundation |
| Session, brands | `session.js` | foundation |
| Clock and windows | `window.js` | foundation |
| Sources and attribution models | `sources.js` | foundation |
| Numbers | `metrics.js`, `defs.js` (catalog), `fmt.js` | foundation (metrics layer) |
| Goals | `goals.js` | foundation |
| Calls | `calls.js`, `calls-war.js` (copied from v5), `modes.js` | foundation |
| Routing and menu | `router.js`, `menu.js`, `app.js` | shell |
| Shell | `shell.js`, `index.html` | shell |
| Look | `tokens.css`, `app.css`, `kit/kit.css`, `theme.js`, `icons.js`, `motion.js` | kit |
| Components | `kit.js`, `kit/ember.js`, `kit/blocks.js`, `kit/tiles.js`, `kit/layout.js`, `kit/panel.js`, `kit/share.js`, `kit/export.js`, `kit/query.js`, `kit/metric.js`, `kit/table.js`, `kit/charts.js`, `kit/dates.js`, `kit/overlay.js`, `kit/adcard.js`, `kit/admedia.js`, `kit/states.js` | kit |
| Pages | `pages/data/index.js`, `pages/design/index.js` + `pages/design/sample.js` | pages |
| Sample world | `pages/_sample/*.json` | foundation (fixtures follow the real worker shapes) |
| Tests | `tests/*.mjs` | everyone |

A new page lands at `pages/<line>/<tab>.js` and is added to `BUILT` in `router.js`; until then the line opens the
workshop placeholder without trying the import.

## Interfaces

Pages print what these return; they never work a number out.

- `metrics.js`: `metric(key, brand, win, opts)` and the named reads (`storeSales`, `orders`, `newCustomers`, `aov`,
  `adSpend`, `platformSpend`, `storeMer`, `newCustomerMer`, `cac`, `creditedSales`, `roas`, `cpa`) return a Metric:
  `{ key, label, value, format, currency, source, window, asOf, state, stateNote, compare, goal, series,
  compareSeries, breakdown, includes, attribution, ordersRoute, definition, brandId }`. `state` is one of ok, pending,
  stale, partial_day, not_connected, error. `opts`: `{ compare: 'none'|'previous'|'year', series, breakdown, model,
  fresh, goal }`. Lists: `adsTable`, `ads` (the list carries `state`), `adsState`, `adDays`, `ordersBehind`, `todayByHour`, `changes`,
  `storeSourceFor`, `metaDaily`, `adCreatives`. A day: `dayHours`, `sameHoursCompare`, `runningEstimate`; plain sums
  `sourceRows`, `monthPace`, `paceScale`, `rebaseMer`, `foldChanges`, `salesSpendByDay`. `opts.compare` also takes `week`.
- `goals.js`: `goalFor(brand, measure, { platform, date, from, preset })` returns
  `{ measure, value, format, name, rung, source, setBy, setAt }`, rung sale, platform, brand, month or none.
  `breakEvenFor(brand, measure)`.
- `calls.js`: `callsFor(brand, opts)`, `callFor(brand, level, objectId)`, `warRoomCall(brand)`, `toDecide(brand)`.
  A Call: `{ id, brandId, level, objectId, objectName, parentName, kind, label, tone, reason, rule, facts, goal,
  decided, window, origin, aiNote, asOf, expiresAt, expired, handsOff, action }`. v6 never sends an action.
- `sources.js`: `SOURCES`, `src(id, note)`, `ATTRIBUTION_MODELS`, `attribution()`, `setAttribution(id)`,
  `modelsFor(brand)`, `modelLabel(id, platform)`, `modelLogo(id, platform)`, `modelsOn(platform)`.
- `window.js`: `windowFor(brand, choice, now)`, `compareWindow(win, kind)` (tagged `kind`; a year window prints its
  year), `choice()`, `setChoice()`, `localDate()`, `addDays()`.
- `session.js`: `session()`, `setSession()`, `onSession()`, `can(session, 'write' | 'owner')` (THE check before any button
  that writes), `viewOnly()`, `brandOf()` (normalizes the real `/api/brands` record:
  connection objects to source ids, `google_ads` to google, disconnected rows dropped).
- `data.js`: `read(path, { worker })` (GET only), `cached()`, `fixture()`, `fixtureFor()`, `shapeSample()`,
  `settingNow()`, `saveSetting()`. `reads.js load()` fires `lx:fresh` when a saved copy was drawn and a newer answer
  came in; the router redraws the page in place.
- Kit: `metricCard`, `metricGrid`, `metricSheet`, `dataTable`, `attributionPicker`, `columnChooser`, `dateButton`,
  `compareButton`, `datePicker`, `calendar`, `sheet`, `drawer`, `popover`, `select`, `menuButton`, `toast`,
  `lightbox`, `confirm`, `barChart`, `lineChart`, `sparkline`, `stackedBar`, `legend`, `adCard`, `adDetail`,
  `openAd`, `mediaBox`, `playAd`, `playThumb`, `videoPlayer`, `callChip`, `empty`, `skeleton`, `errorState`, `staleStamp`, `aiNote`, `tooltip`, `modelName`.

## Sample vs real

| Piece | Real | Sample only |
|---|---|---|
| Store numbers, spend, MER, CAC, AOV | `/api/client`, `/api/overview`, `/api/hub/store`, `/api/hub/paid`, `/api/google/ads` | |
| Attribution (all five models) | `/api/hub/paid?model=`, `model=platform` for the platform count | |
| Goals | `/api/season/war`, `/api/brand/rules`, `/api/brands`, `/api/client` goals | |
| Calls | `/api/buyer-list`, `/api/standing`, `/api/activities` | |
| Orders behind a number | `/api/hub/orders` | |
| Change log | `/api/activities` (limit 2000, local dates) | |
| Ad video | `/api/ad-video`, `/api/ad-original` (account-health, on Play) | no media files: "Video could not load" |
| Ad thumbnails, landing page, status | | not read yet: needs the `/api/ad-creatives` read; cards show the placeholder |
| TikTok spend per brand | `/api/tiktok/report` when it answers | all brands view reads TikTok from `channels[]` through Triple Whale |
| Design sheet | | all of `pages/design/sample.js` (the same Northlake world as the fixtures) |
| Every page but Data and Design | | workshop placeholder |

Fixtures agree with each other and with the design sheet (Northlake Golf, Nov 21 to 27: store sales $90,500, ad
spend $25,000 = Meta $19,800 + Google $4,800 + $400 extra costs, MER 3.62x). Copper Kettle Pets has no Triple Whale
and two days Shopify has not synced (absent from its rows, as the worker sends them). Summit Sticks is hands off.
`client.json` carries a fixture-only `_windows` block so a compare read for the previous period or year answers
with its own numbers.

## Look and fonts

The look is Ember Night (mockup D, approved): `tokens.css` (light and dark, the system setting or the person's pick
from the profile menu, `theme.js`), `app.css` (base and shell), `kit/kit.css` (the Ember parts). The kit is
documented in `kit/README.md`. Onest (text) and Bricolage Grotesque (big numbers) load from Google Fonts through a
`<link crossorigin>` in `index.html` (crossorigin so the share picture can embed them). Self hosting is open.
