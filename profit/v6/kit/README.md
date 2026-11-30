# v6 kit (Ember Night)

Everything the pages share. Page agents use these parts and do not edit them; ask the foundation for a change.
Import from `../../kit.js` (it re-exports every file here) or from the file itself. Styles: `tokens.css`
(colors, light and dark), `app.css` (base and shell), `kit/kit.css` (the parts below). Every number a part prints
comes from `metrics.js`; a part never works one out.

Rules that hold everywhere: "Suggestions", never the engine's word; data only by default; plain chart titles; marks
only for facts (goal, break-even, Now); American English; no em or en dashes on screen.

## Shell (`shell.js`)

The router calls `frame(route, { line, tab, controls })` and the page gets `ctx.setHead(opts)`:

```js
export default {
  title: 'Home',
  controls: ['range', 'compare', 'attribution'],          // the top bar draws only what the page lists
  async load(ctx) { return metrics.storeSales(ctx.brand, ctx.win, { compare: ctx.compare }); },
  render(el, ctx, m) {
    ctx.setHead({
      title: 'Home', hideTitle: true,                        // Home shows no title row (an sr-only h1 stays)
      asOf: m.asOf, sources: [{ id: 'shopify', name: 'Shopify', asOf: m.asOf, state: m.state }],  // the as-of chip
      actions: [shareButton({ page: true, title: 'Home', range: ctx.win.dates, source: 'Shopify, Meta', target: () => el })],
      ownPeriod: null,                                       // { label: 'November', reason: 'The plan goes by month' } locks the date pill
      ownModel: false,                                       // true locks attribution to the brand default (Reports, share links)
      area: null,                                            // 'Changes' on pages that live under More on a phone
    });
  },
};
```

Rail: Home, Ads, Creative, Store, Customers, Plan, Reports, Changes; agency lines icon only below a hairline (from
`menu.js`); bell and the profile menu (theme: System, Light, Dark, saved per person; My day; Profile; Brand settings;
Data and Design sheet; Sign out). Top bar: brand switcher (keeps page, tab, range, model), date, compare, attribution,
the as-of chip, Data only / Suggestions (default Data only, `modes.js`), then `actions`. Phone: brand, bell, profile;
one chip that opens one sheet for dates, compare, attribution and Show; tabs Home, Ads, Creative, Store, More.
Keys: D date, A attribution, B brand. Off the brand default model a line reads "Viewing First click, not the brand
default" with Reset.

Theme (`theme.js`): `themePick()`, `setTheme('system'|'light'|'dark')`, `resolveTheme(pick, systemDark)`, `contrast(a, b)`.
`?theme=dark` in the address wins (screenshots).

## Blocks (`blocks.js`)

```js
block({ title: 'Spend and sales by source', range: 'Nov 21 to 27', source: 'Spend: each platform · Credited sales: Last click',
        brand: brand.name, actions: [crossControls({ breakdowns: ['platform', 'campaign'], win })], flush: true }, table.el)
block({ title: 'Sales by hour', range, source, glow: true, hero: true }, heroNumber({ value: m.value, format: 'money', label: 'Store sales · live', live: true }), chart.el)
deltaChip({ value: 14443.62, prev: 12896.09 })            // +12% chip, the word and arrow, never color alone; good: null for spend
platformLabel({ id: 'meta', name: 'Meta', note: 'Facebook and Instagram' })
notConnected('Sales by region: not connected yet')        // prints "Not in <app> yet: Sales by region." TEAM ONLY (null for a client); never a fake number
notConnected('The store is not connected')                // a real state keeps its words and shows to everyone
srcIcon(m.source, { key: m.key })                         // THE source icon on a number: focusable, hover + focus tooltip (where from, how worked out)
```

Source icons (fix 5, 11-30): every logo that marks where a number comes from is `srcIcon` (kit.js): a span with
tabindex 0, role img, an aria-label and the shared tooltip, text from sources.js `sourceTip` (the app icon on New
customer MER reads "Calculated by <app>: new customer sales / ad spend"). kpiTile takes `source` (the metric's Source)
or `logo` (an id) plus `key` / `formula`. A logo inside a link or a button stays a plain svg (no focusable inside a
control): channels' linked rows, sortable table heads, picker options.

Every block has the share menu (`share: false` to leave it out). `tag: 'h3'` for small cards. `.ember-bleed` is the
page-level glow behind the live day (Home only).

## Charts (`ember.js`)

All inline SVG; one tab stop per chart, Left and Right read each point, the tooltip shows on hover and on focus.

```js
const c = hourlyChart({ hours, lastWeek, mer, goal: 2.5, breakEven: 1.8, now: 14, lastLabel: 'Last Sun, Nov 22', title: 'Sales by hour' });
// hours / lastWeek / mer: 24 values each (null where not reached or meaningless). Legend toggles switch the MER and
// compare lines; c.setLines({ mer: false }). The ONE gradient bar by hour (Cole 11-30, fix 1), the compare day a dashed
// step line; promo: true = the marketing render (dot columns, its own ramp, all lines on, glow up, #/design?promo=1
// only). No page draws dots.
lineArea({ series: [{ label: '2026-11-21', value }], compare: [...], goal, goalLabel, format: 'money', compareLabel: 'Nov 14 to 20', area })
  // a monotone line; area: true only when the line is a total (a running total); the compare is a dashed line
barsChart({ series, compare, lit: series.length - 1, goal, goalLabel: 'Plan pace $13.3K a day', format: 'money' })
  // gradient bars; the compare is ONE dashed step line over the bars
spark(values, { ghost, goal, goalLabel, label })
bullet({ value: 2.77, goal: 2.5, breakEven: 1.8, max: 4, label: 'Store MER' })
splitBar({ rows: [{ id: 'meta', label: 'Meta', value: 3640 }, ...], format: 'money', label: 'Ad spend by source' })
sourceColor(id)     // DEPRECATED shim: 'var(--data)' for every id (rule 3: platforms by logo or name, never bar color)
sourceLegend(rows, { format: 'money', total })
pointName('2026-11-21')  // 'Nov 21'
```

## Tile grid (`tiles.js`, state in `layout.js`)

```js
const grid = tileGrid({ id: 'home', brandId: brand.id, catalog: [{ key: 'store_mer', label: 'Store MER', group: 'Blended' }, ...],
  defaults: { items: [{ kind: 'section', title: 'Store' }, { key: 'store_sales', size: 'l' }, { key: 'orders', size: 's' }] },
  render: (tile, { size }) => tileBody(tile),           // tile.custom + tile.shape ('number','spark','bars','line','split') for custom tiles
  onOpen: tile => openMetric(tile.key) });
el.append(grid.el);
```

Edit layout: drag by the handle (follows the pointer 1:1), or focus the handle: arrows move, + and - resize (S, M, L,
wide), Delete removes. Add tile (catalog with search), Custom tile (data point + shape + name), Add section (rename
in place), "Reset to default layout" (asks in the page first). The button is "Edit layout"; every change saves as it
is made (no Save), Done only leaves. Saved per person and brand under `tiles:<id>:<brand>`. Reduced motion drops the settle slide.

## Data table (`table.js`)

`dataTable(spec)` as before (sticky head, sticky first column, sort, column picker per table, tree rows, totals row,
keyboard grid) plus saved views (`spec.id` set: Views menu to name, save, switch, delete; per person) and a phone
"Scroll for more" hint. Check a totals row with `addsUp(rows, total, ['spend', 'sales'])` from `layout.js` before you
draw it; never sum a ratio column. Rule 5 is the table's job: a money column holding $1,000 or more prints whole
dollars on every row, the total and the compare line under a cell; a custom `c.cell(r, { whole, cur })` gets the
column's answer as its second argument (the total row also gets `total: true`), so pages never call `wholeColumn`.

```js
const t = dataTable({ id: 'ads.meta.campaigns', label: 'Meta campaigns', columns, rows, total, compare: true, toolbar: [crossControls({ breakdowns: ['campaign', 'adset', 'ad'], win })] });
```

## Breakdown and compare (`blocks.js` + `query.js`)

State lives after `?` in the hash so a shared link opens the same cut: `?by=campaign&cmp=week&cf=&ct=&panel=&view=`.

```js
crossControls({ breakdowns: ['platform', 'campaign', 'adset', 'ad', 'product', 'channel', 'day', 'week', 'month'], win, onChange: (state, cmpWin) => reload(state, cmpWin) })
crossNow()            // { by, cmp, custom, panel, view } from the address
compareFor(win, s)    // { kind, from, to } for previous, week (same day last week), year, custom
onQuery(fn)           // the address changed (Back, a pasted link)
```

List only the breakdowns `metrics.js` can serve for that page. The router does not redraw a page when only the part
after `?` changes; it fires `lx:query`.

## Share (`share.js`, PNG and PDF in `export.js`)

```js
shareButton({ target: () => sectionEl, title: 'Store MER', range: 'Nov 21 to 27', source: 'Store sales / all ad spend', brand: brand.name })
shareButton({ page: true, title: 'Home', ... })          // the orange Share button for a whole page
```

Copy as image, Download PNG, Download PDF. The picture adds a header (title, brand and dates, source line) and a
footer (app name, brand, time). PNG and PDF writing is the v5 Black Friday export, ported (3x, the clipboard falls
back to a download, a hand written PDF). The DOM capture is html-to-image 1.11.11 from jsDelivr, loaded on first use.
Elements with `.no-export` are left out of the picture.

## Metric panel (`panel.js`)

```js
openPanel({ key: 'store_mer', title: 'Store MER', sub: 'Nov 21 to 27', source: 'Store sales / all ad spend',
  tabs: [{ id: 'bars', label: 'Bars' }, { id: 'compare', label: 'Comparison' }, { id: 'breakdown', label: 'Breakdown' }, { id: 'orders', label: 'Orders' }],
  render(body, { tab, key, setTitle }) { body.append(...) } });
openFromAddress(key => openPanel(specFor(key)))   // on page load: ?panel=store_mer opens it
```

Right side on a desktop, bottom sheet on a phone that follows the finger (drag the handle down, or flick). Escape,
Back, the close button and the scrim close it; focus is trapped and returns to where it came from.

## Batch 1b foundation (Cole's batch 1 review, decided fixes 1 to 8)

Everything below is exported from `kit.js` (and the grain helpers also from `metrics.js`). The section
"Numbers, grain and the chart gallery" on `#/design` shows each part on the sample world.

### One number rule (`number.js`, fix 1 and 2)

Every number a person reads: hero, tiles, the metric panel, reports, tables, tooltips.

```js
numText(10714.38, 'money')   // '$10,714'   ($1,000 and up: no cents)
numText(35.12, 'money')      // '$35.12'    (under $1,000: cents, full size; money_precise follows the same rule)
numText(2.6875, 'ratio')     // '2.69x'     (always 2 decimals)
numParts(2.69, 'ratio')      // { text: '2.69x', main: '2.69', suffix: 'x' }  (only a ratio's x may be smaller)
bigNumber({ value, format, cur, size: 'hero' | 'panel' | 'tile' | 'stat', label, tone: 'muted' })
heroNumber({ value, format, cur, label, live, sub })   // uses bigNumber; no underline in either theme
```

`bigNumber` (superseded by the chart decisions: it now prints in flat `--data`, the bar orange) puts the color on the WHOLE number (sign, digits, decimals, x); the x is 70% size in the same
color. Never split a number into a small cents or a small decimals part again (the metric panel's `leadNumber` in
`pages/metric/index.js` still does: swap it for `bigNumber({ size: 'panel' })`). `dataTable` money cells and every
Ember chart tooltip already use `numText`. Compact axis ticks keep `fmtValue(v, f, { compact: true })`.

### Grain follows the range (`grain.js`, fix 4)

```js
grainFor(range, pick)       // { days, grain: 'hour'|'day'|'week'|'month', toggle: null | ['day','week'] | ['week','month'], default, label: 'by day' }
                            // 1 day hour; 2-31 day; 32-120 day with Day/Week (Week first from 90); 121+ week with Week/Month (Month first over 300)
compareRange(range)         // the same number of days just before: draw it at the same grain
stepUnit(grain)             // 'day' | 'week' | 'month': the hero panel's arrows
stepPoint(date, dir, grain, { weekStart })   // the bucket start one unit back (-1) or on (+1)
bucketStart(date, grain, { weekStart })      // weekStart 1 = Monday (default), 0 = Sunday
bucketize(points, grain, { from, to, weekStart })  // [{ key, from, to, days, full, value }] sums; a cut edge bucket has full false
bucketRatio(num, den, grain, opts)           // MER per week = sum(sales) / sum(spend), never a mean of daily ratios
bucketLabel(b, grain), bucketTick(b, grain), grainLabel(grain)
grainToggle({ info: grainFor(...), onChange })   // the Day/Week or Week/Month switch, null when the range offers none
```

Put the grain in the chart subtitle (`range: 'Aug 31 to Nov 29 · ' + grainLabel(g.grain)`).

### The chart a range asks for (`ember.js`, fix 5)

```js
grainChart({ grain, style, hours, lastWeek, mer, goal, breakEven, now, series, compare, compareLabel, format, phone, width })
  // grain 'hour': hourlyChart on a desktop AND a phone (gradient bars by hour, the MER line; a phone draws it at 420
  // wide, plotH 180); any other grain: bars of bucketize() rows with the compare as a dashed step line.
  // -> { el, kind: 'hour' | 'bars', style: 'bars', grain }
hourlyMarkup(o)      // the hourly chart's SVG as text, no DOM (node tests)
dayTag('2026-11-28') // 'Sat, Nov 28': a closed day's legend name, the same on Home, the panel and Ads
dotValue(maxHour)   // the promo render's dot step only (DOT_LADDER); no page uses it
```

`hourlyChart` is the single day hero (Cole 11-30, fix 1, final; it replaces the 11-29 "dot columns" note): the ONE
gradient bar per hour on a $ axis with 2 or 3 round ticks, on Home and in the number panel, desktop and phone, the
legend naming the day ("Sat, Nov 28"), the running MER line, the compare day as ONE dashed step line ("Dashed: Fri,
Nov 27"). Dot columns are drawn only by the promo render (`promo: true`, #/design?promo=1); `style: 'dots'` is ignored.

### Lines (`kit/curve.js`, design note 5)

`monotonePath(pts)` is the one line curve: a monotone cubic (Fritsch-Carlson, d3 curveMonotoneX). Between two points
it never passes their min or max, so it invents no peak or dip; a flat run stays flat, a turn is flat at the turning
point; a null breaks the line; two points are a straight segment. Every app line uses it: the hourly Store MER line,
`lineArea` and its compare and estimate, `spark`, `straightLine` (Store MER), `multiLine`, `charts.js` lines and
sparklines, the Ads daily chart and ad sheet lines, the gallery's lines. No area fill unless the line is a total
(`lineArea({ area: true })`: Home's running total, the gallery's running sales against the plan). The promo render
keeps its own curve. `tests/ember.mjs` checks every control point against the two points it joins.

### Hover and keys on every chart (fix 6)

Every primitive is one tab stop with a hover AND keyboard tooltip of exact values: `hourlyChart`, `lineArea`,
`barsChart`, `stepChart`, `histogram`, `multiLine` (Left / Right), `heatmap` and `matrix` (arrows by cell),
`flowChart` (arrows walk the links), `splitBar` (Left / Right per part), `bullet` (focus or hover), `spark` when
given `labels`. New options:

```js
lineArea({ series, compare, format, height, xLabels: 'all', yTicks: 2.5, tick: (p, i) => 'Mon', tipLabel: (p, i) => 'Monday, Nov 23',
           marks: [{ value: 1.8, label: 'Break-even 1.80x', kind: 'be' }], compareLabel: 'Previous week' })
           // x labels always (every point at 8 or fewer), 2 or 3 y ticks, the previous period DASHED: the Reports hero line
barsChart({ series, compare: [values], compareLabel, marks, tick, tipLabel })
spark(values, { labels: dates, format, ghost, ghostLabel, label })   // with labels it returns a .chwrap chart
```

### Chart gallery parts (`gallery.js`)

```js
stepChart({ series, compare, format, marks })
histogram({ values | bins, binCount, format, unit: 'orders', median: true | number })   // Median mark; median(values)
heatmap({ rows: [{ label, note, cells: [0..1 | null] }], cols, format: 'pct', rowHead })  // cohort retention, a real <table>
matrix({ labels, values: [[n]], format: 'count' })                                       // channel overlap
flowChart({ columns: [[{ id, label, value, thumb }]], links: [{ from, to, value }], columnLabels, valueLabel, view })
                                                                                         // 2-3 columns, thumbnails, Chart / Table switch
multiLine({ series: [{ label, points: [{ label, value }], strong }], format, xLabel })    // LTV by cohort
cellBar({ value, max, format, tone: 'under' })                                           // table in-cell bar (the number printed)
```

### Empty chart, break-even, customize (fix 7)

```js
lastLoadedChart({ date, back: 7, load: async date => data, render: (data, date) => node, dayName: date => 'Nov 27' })
findLastLoaded({ date, back, load, isEmpty })   // -> { date, data, tried } | null
breakEven(brand, 'store_mer')          // metrics.js: the sale ladder's be (war.ladder.be), holdLine = ladder.hold
breakEven(brand, 'new_customer_mer')   // be_new on the War Room row (ah /api/standing)
```

`goals.breakEvenFor` reads the same fields, so Home, the panel and Reports draw the line without a change (it read
`war.war.thresholds.hold`, which the live read never carries; that is why Home said "No break-even set").
Tile grid customize mode: one dashed outline on the tile, the grip, name, size and remove in a strip on top (never
over the content's share button); a `.eb` or `.mcard` drawn inside a tile no longer draws a second box.

### Tables (`table.js`)

The name column is sticky with a scroll shadow once scrolled. New: `wrapNames: true` (names wrap to two lines, the
full name in the kit tooltip; without it names truncate with the tooltip), `zeroFlag: 'purchases'` or
`{ key | test(row), label: 'No sales' }` (muted row and a flag beside the name).

### Shell

- The five agency lines sit behind ONE labeled rail button, Agency, that opens their menu.
- A visible theme button (sun or moon) in the top bar and on the phone row opens System / Light / Dark; the profile
  menu keeps its own.
- The All brands MER strip under the top bar for owner and team logins (never a client, hidden under 768px):
  `metrics.allBrandsMer()` = one read of ah `/api/standing` (the War Room's stored check-in), today's store MER per
  brand against its KPI, "under" when below, each chip opens that brand.

### Batch 1b integration (shared fixes the page agents flagged)

- `barsChart`: always 2 or 3 round y ticks, the top one at or above the larger of the series, the compare and the
  marks; tick labels are drawn after the bars with a surface knockout (`.ch-ax-in`). `lit: -1` lights no bar (a closed
  day); null or absent still lights the last. `compare` takes plain values or `{ value, label, partial }`, and the
  tooltip names that bucket's own dates and "(partial)". `compareLoading: true` holds the legend slot ("Compare,
  reading") while the earlier period is read.
- Mark names (goal, break-even) in `lineArea` and `barsChart` sit at the RIGHT end of their line, inside the plot,
  text-anchor end (11-29: at the left they ran into the y ticks, "Goal 2.50x" on "2.00x"). `markSpots(marks, { right,
  top, bottom, avoid, alt, charW, h, pad })` places them: just above the line, else just below, else a step further
  out, never on an avoid box (the last bar, the last point, a value label) or another name; when the right end is
  blocked it tries each `alt` right edge (left of the last bar). The metric panel's day bars use it for their pills.
  `hourlyChart` keeps its names at the left: its ticks sit outside the plot and its MER line ends on the right.
- Ratio metrics carry `parts: { num, den, numC, denC }` (the two parts by day: store MER, new customer MER, CAC, AOV,
  ROAS, CPA), so a week or month is `bucketRatio(num, den)`. Home tiles follow the page grain through
  `homedata.tileBuckets(m, grain, win, compareWin)`.
- Store sales scope (metrics.js `STORE_SCOPE`, `storeRead`, `scopeOf`): store sales and Store MER are meant to be the
  online store only. Today no read has that split, so every store number carries `includes` = "All channels, online
  store split not read yet" and the formula "Sales minus tax, every Shopify channel". A read that sends `web_sales`
  (or `sales_web`, or `by_source.web`) on its totals, rows and hours becomes the store sales figure everywhere, labelled
  "Online store only" / "Online store sales, minus tax".
- `hourlyChart` prints every ratio through `numText(v, 'ratio')`: the right MER axis (1.00x), the mark names and the
  legend ("MER goal 2.50x", "Break-even 1.50x"), the Running MER tooltip row.
- `grainChart`: the phone hour branch names the day in its legend (`seriesLabel: o.dayLabel`) and lights no bar on a
  closed day; the day / week / month branch turns bucketize rows in `compare` into per-bucket labels.
- `spark(values, { goal, breakEven })`: a second hairline for break-even beside the goal.
- `splitBar`: the tooltip share rounds to whole percents like the legend and the aria label.
- Every `wireTip` chart (and the gallery's `wireMarks`) clamps the tooltip inside the chart box (no sideways scroll at
  390) and reads on a touch TAP (pointerup with pointerType touch focuses the chart and shows the nearest point;
  `touch-action: pan-y` keeps vertical scrolling).
- `deltaChip`: under half a percent it prints "0%" with no arrow and no sign; a minus is U+2212, never a hyphen.
- `goals.goalText`: ratio goals print 2 decimals ("MER goal 2.50x", "Goal ROAS 2.50x (no store goal set)").
- `select` options may carry `face`, a shorter word for the closed button (the compare picker reads "vs prev period"
  and "vs last year"); the top bar drops the date text under 1600px, and a custom range names its dates once.
- Tables: the phone "Scroll for more" hint sits ABOVE the table, right aligned (it covered the total row).
- CSS: a muted or empty `bigNumber` in light theme is plain ink (the light gradient rule outranked `.bn.muted`);
  `.tbl.cmp td.num > *` stacks every child except `.c-gb`; heatmap cells start at 14% (never near white in light);
  flow chart bands are darker; the flow chart Table view scrolls inside its own box; an error state wraps its button
  under the text in a narrow card.
- Metrics: `changes()` sets `capped` when the answer was cut (`_preview_cut`, `truncated` or `capped` on the
  answer), so a cut list reads "Partial list"; `adSpend()` carries `partial: true` and `missing: [platform ids]` when
  a connected platform's spend read failed (state stays 'ok' so no page breaks; read `missing` to say it).

## Chart decisions: app-wide rules in the kit (step 1)

The 86 chart decisions' section notes are final. These parts carry them; pages use them and never restyle bars.
All of them show on `#/design` (section "Bars, colors and the tile"); `tests/bars.mjs` checks them.

### The ONE bar (`kit/bar.js`, rule 2)

The ember fill (Cole 11-29 design note 2): a soft vertical gradient, `--data-hi` at the top to `--data-lo` at the
foot, the same stops in light and dark. SVG bars fill `url(#lx-bar-grad) var(--data)` from kit.css (`ensureBarDefs`
puts the one gradient in the page; a copy taken out of the page falls back to flat `--data`); HTML bars use a CSS
`linear-gradient` of the same stops. No glow or shadow. Columns have rounded tops and a square foot; one radius
(`BAR.radius` 4px, `--bar-r`), one gap (`BAR.gap` 2px, `--bar-gap`); the track is always 100% (a share of the total, or the largest row: say `SCALE_NOTE.largest`,
"Bars to the largest row", once in the subtitle). Every bar chart, ranked list, in-cell bar, split, stack and
bullet fill goes through it.

```js
BAR, BAR_KINDS                      // kinds: data | part | cmp | wait | miss | loss (classes bk bk-<kind>)
barRect(x, y, w, h, { kind, cls, attrs, round: 'top'|'all' })   // SVG markup string (every SVG bar)
barNode(x, y, w, h, opts)           // the same as a node
columnMarkup({ x, w, y, base, kind, cls, attrs })   // one column, rounded top (the compare is never a bar)
stepMarkup(slots, { cls })          // the compare period: ONE dashed step path, slots [{ x0, x1, y } | null] (design note 3)
hbar({ value, max, kind, height, label, format, tick, tickLabel, prev }) // one horizontal bar, track = 100% of max; prev = dashed tick
stackBar({ parts: [{ id, label, value, kind }], total, format, label, height, legend, values })  // 100% stack
barList({ rows: [{ label, logo, thumb, value, prev, kind, note }], format, scale, max, share, label, prevLabel })
                                    // ranked list -> { el, note } (note: the scale sentence for the subtitle)
cellBar({ value, max, format, tone: 'under', kind, cur, whole })  // table cell: number + thin bar
barScale(rows, { scale: 'largest'|'total'|n }) -> { max, note }; barShare(value, max) -> 0..1
barSwatch(kind)                     // legend swatch; ensureBarDefs() puts the hatch pattern and the bar gradient in the page
```

Kinds (rule 3): `data` the number, `part` the second part of a stack or a subtraction (returning, costs, no sale),
`cmp` the video median benchmark only (a compare period is the dashed step line, never a bar), `wait` hatched: waiting or not enough
data, `miss` outline: missed (under goal), double counted or hidden, `loss` the same orange below $0 with a minus.
A stack alternates data / part; never tell platforms apart by color: logo or name in the legend.

Ported onto it: `barsChart` (compare = dashed step line, losses below the baseline), `hourlyMarkup` bars (the
compare day is the dashed step line; the promo dots keep their ramp), `kit/gallery.js` histogram, `bullet` / `miniBullet` fills
(under goal = outline), `splitBar` / `stackedBar` (stackBar), `cellBar` (moved here; `kit/gallery.js` re-exports),
the metric sheet's split and share bars, `barChart` in charts.js, app.css meters / share / funnel bars, the gallery
parts' fills (the gradient by CSS class; their rects keep their own corners). Token level only (structure still local, page owners): `pages/metric/bars.js` (columns and the step line from the kit), Home `.hm-pbar`,
`.hm-share`, `.hm-sr-b`. `barList` prints whole dollars on every row (and the tooltip) when a money list holds
$1,000 or more; pass `cur`.

### Store sales chart and Store MER line (`kit/storesales.js`)

The ONE Store sales chart (Home, Reports; Store > Sales and Plan next): `grainChart({ store: true, grain, series,
compare, mer, goal, showMer, onToggle, lit })` draws `storeSalesBars` for day, week or month (hour stays
`hourlyChart`). A partial bucket is kind `part` with "(N of 7 days)" on hover; the compare period is ONE dashed step
line over the bars ("Dashed: Nov 15 to 21"); the Store MER line sits on a right axis behind a legend switch ("Store MER goal 2.50x").
`straightLine({ series, marks, format })` is the Store MER line (the name stayed): a monotone curve, a dot per point, no fill, ratio
axis at 2 decimals, mark names at the end farther from the line. `*Markup` variants return SVG text for node tests.
Chart lines (`.la-line`, `.hc-mer`, `.sl-line`) draw in `--data`, the headline orange. `hourlyChart`, `barsChart` (and
the phone hour bars) and `lineArea` take `padL` / `padR`, so stacked hour rows share one x axis.

### Month pace and Sales by channel (`kit/monthpace.js`, `kit/channels.js`)

`monthPlan(brand, day)` is the one plan number (Home, Reports, Plan). `monthPaceRows({ rows, day })` prints
"$80,000 of $50,000 (160%)", plus "Over" only for spend past plan. `salesByChannel({ t: sourceRows(...), model,
spendFails, links })` is the channel table on Home and Reports; its in-cell bars run to the largest row of each
column, said once in the table caption. `metrics.creditBySource` is its hub read.

### Card head (`kit/blocks.js`)

`block({ title, range, source })`: the subtitle is `range` only (dates, items, sort and model, rule 1); `source` is
a chip in the card head.

### Color tokens (`tokens.css`, rule 3)

ONE ORANGE (design note 4): `--data` `#F26411` (the headline number, `.bn`, flat), `--data-hi` `#FF8A3D` and
`--data-lo` `#EC5A0B` (the bar and dot gradient) are set once in the light block and never in a dark block, so bars,
dots and the hero number are the same orange in light and dark (`tests/ember.mjs` parses tokens.css). Only the glow
behind (`--glow-a`) differs by theme; small orange text stays `--brand-ink` (it changes by theme for contrast).
`--data-2` light orange (second part), `--data-cmp` muted gray (the video median benchmark only), `--ch-step` the
compare's dashed step line, `--data-track` the empty track. Red and green only on change chips and status words. `sourceColor()` is a shim returning
`var(--data)`; the `--src-*` tokens stay for marks that are not bars.

### Shared tile (`kit/tile.js`)

```js
kpiTile({ key, label, logo, value, format, cur, change, changeLabel, chip, cmp, chart, trend, foot, state, goal, size, trendKind })
changeChip({ key, change, value, prev, label })   // green good, red bad, gray when the metric has no direction
changeTone(key, change) -> 'good'|'bad'|'flat';  betterOf(key) -> 'up'|'down'|null  (spend: null, CPA / CAC: down)
trendKind({ key, oneDay, grain }), HOURLY_KEYS, LAST7_CAPTION   // the tile trend rules (homedata re-exports them)
```
`chart` is a node the page drew; or pass `trend: { series, labels, ghost, ghostLabel, goal, goalLabel, caption }`
for the plain spark. Home's, Ads' and Reports' tiles render through it. A miss on a lower-is-better metric (CPA,
cost per new customer) reads "over goal" with an up arrow; the head wraps on a phone so a long name never pushes
the chip past the tile edge. Ratios print the x at full size (rule 5).

### Attribution (`sources.js`, rule 4)

```js
pickerModels(platform, brand)  // rows in order: First click, Last click, Triple Attribution, Triple Attribution + views,
                               // Meta, Google, TikTok, Snapchat, YouTube. { id, label, logo, use, disabled, note }
ATTRIBUTION_NAMES, ATTRIBUTION_MODELS, DEFAULT_MODEL ('tw_pixel' = Last click), modelOf(id), modelReady(id)
withModel('ROAS', modelId, platform)   // 'ROAS, Last click': every ROAS / CPA column names its model
vsPixel('meta') 'Meta vs pixel'; pixelSees(0.62) 'pixel sees 62% of orders'; attributed(key) (never spend)
```
Backing reads: First click = fullFirstClick, Last click = lastPlatformClick (the default), a platform's own number =
model=platform on that platform's page. Triple Attribution, Triple Attribution + views, Snapchat and YouTube have no
read: disabled, note "Not connected". On a mixed page a platform row is disabled "On its own page". Legacy ids
`tw_last` / `tw_linear` still resolve for old links but are never offered; an unknown id is the default.
`attributionPicker` shows the disabled note. The shell's picker and phone sheet use `pickerModels`.

### Titles and numbers (`defs.js`, `kit/number.js`, rules 1 and 5)

```js
TITLES, title(key)             // Store sales, Ad spend, Store MER, New customer MER, New customers, Cost per new customer,
                               // Orders, Sales, ROAS, CPA, AOV, LTV, Repeat rate, Profit after ads, Channel, Sales channel
RENAMED, plainTitle(text)      // Cost per order / Cost per sale -> CPA; Left after ads / Contribution after ads ->
                               // Profit after ads; CAC -> Cost per new customer (CATALOG.cac label changed)
wholeColumn(values, format), columnText(v, format, { whole }), columnFormatter(values, format)
pointsText(delta)              // '+1.2 pts': rate changes in points
```
`dataTable` applies the whole-dollar rule to every money column by itself (rows and total); a custom `cell` that
prints money passes `whole` (cellBar takes it).

### Hidden charts (`kit/registry.js`, rule 7)

```js
CHART_REGISTRY (86 rows: id, area, title, was, verdict, source), chartById(id), chartStatus(id)
showChart(id, { route, sample, data }), gateChart(id, build, opts), sampleAllowed(), HIDDEN_CHARTS
```
`needs_source`, `no_source` and `cut` charts are not drawn on live pages. Sample numbers show only with `?sample=1`
or on `#/gallery` and `#/design`. Pass `data: 'sample'` for a chart built on sample numbers. An id not in the list
draws (add it).
