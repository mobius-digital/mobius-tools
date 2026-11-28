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
- Real mode reads the session v5 stored (same origin, the shared session keys). Only the owner opens v6; anyone
  else gets a short note with a link to v5.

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
| `readonly.mjs` | `read()` refuses a method or a body; only `data.js` and `engine.js` open the network |
| `public.mjs` | sample world only, no ids or keys, no dashes, the product name in `config.js` only |

## The rules

1. Edit only inside `profit/v6/`.
2. Read only: `data.js read()` is the one network door and it only sends GET. Settings save in this browser.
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
| Look | `tokens.css`, `app.css`, `icons.js`, `motion.js` | kit |
| Components | `kit.js`, `kit/metric.js`, `kit/table.js`, `kit/charts.js`, `kit/dates.js`, `kit/overlay.js`, `kit/adcard.js`, `kit/states.js` | kit |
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
  fresh, goal }`. Lists: `adsTable`, `ads`, `adDays`, `ordersBehind`, `todayByHour`, `changes`, `storeSourceFor`.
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
- `session.js`: `session()`, `setSession()`, `onSession()`, `brandOf()` (normalizes the real `/api/brands` record:
  connection objects to source ids, `google_ads` to google, disconnected rows dropped).
- `data.js`: `read(path, { worker })` (GET only), `cached()`, `fixture()`, `fixtureFor()`, `shapeSample()`,
  `settingNow()`, `saveSetting()`. `reads.js load()` fires `lx:fresh` when a saved copy was drawn and a newer answer
  came in; the router redraws the page in place.
- Kit: `metricCard`, `metricGrid`, `metricSheet`, `dataTable`, `attributionPicker`, `columnChooser`, `dateButton`,
  `compareButton`, `datePicker`, `calendar`, `sheet`, `drawer`, `popover`, `select`, `menuButton`, `toast`,
  `lightbox`, `confirm`, `barChart`, `lineChart`, `sparkline`, `stackedBar`, `legend`, `adCard`, `adDetail`,
  `openAd`, `callChip`, `empty`, `skeleton`, `errorState`, `staleStamp`, `aiNote`, `tooltip`, `modelName`.

## Sample vs real

| Piece | Real | Sample only |
|---|---|---|
| Store numbers, spend, MER, CAC, AOV | `/api/client`, `/api/overview`, `/api/hub/store`, `/api/hub/paid`, `/api/google/ads` | |
| Attribution (all five models) | `/api/hub/paid?model=`, `model=platform` for the platform count | |
| Goals | `/api/season/war`, `/api/brand/rules`, `/api/brands`, `/api/client` goals | |
| Calls | `/api/buyer-list`, `/api/standing`, `/api/activities` | |
| Orders behind a number | `/api/hub/orders` | |
| Change log | `/api/activities` (limit 2000, local dates) | |
| Ad thumbnails, video, landing page, status | | not read yet: needs the `/api/ad-creatives` read; cards show the placeholder |
| TikTok spend per brand | `/api/tiktok/report` when it answers | all brands view reads TikTok from `channels[]` through Triple Whale |
| Design sheet | | all of `pages/design/sample.js` (the same Northlake world as the fixtures) |
| Every page but Data and Design | | workshop placeholder |

Fixtures agree with each other and with the design sheet (Northlake Golf, Nov 21 to 27: store sales $90,500, ad
spend $25,000 = Meta $19,800 + Google $4,800 + $400 extra costs, MER 3.62x). Copper Kettle Pets has no Triple Whale
and two days Shopify has not synced (absent from its rows, as the worker sends them). Summit Sticks is hands off.
`client.json` carries a fixture-only `_windows` block so a compare read for the previous period or year answers
with its own numbers.

## Fonts

Geist and Geist Mono load from Google Fonts through `<link>` tags in `index.html`. Self hosting is open: when
`fonts/geist-var.woff2`, `fonts/geist-mono-var.woff2` and `fonts/OFL.txt` are in the repo, swap the links for the
`@font-face` rules noted at the top of `tokens.css`.
