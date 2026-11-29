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
block({ title: 'Spend and sales by source', range: 'Nov 21 to 27', source: 'Spend: each platform · Credited sales: Triple Whale pixel',
        brand: brand.name, actions: [crossControls({ breakdowns: ['platform', 'campaign'], win })], flush: true }, table.el)
block({ title: 'Sales by hour', range, source, glow: true, hero: true }, heroNumber({ value: m.value, format: 'money', label: 'Store sales · live', live: true }), chart.el)
deltaChip({ value: 14443.62, prev: 12896.09 })            // +12% chip, the word and arrow, never color alone; good: null for spend
platformLabel({ id: 'meta', name: 'Meta', note: 'Facebook and Instagram' })
notConnected('Sales by region: not connected yet')        // Page book rows marked "needs a data source"; never a fake number
```

Every block has the share menu (`share: false` to leave it out). `tag: 'h3'` for small cards. `.ember-bleed` is the
page-level glow behind the live day (Home only).

## Charts (`ember.js`)

All inline SVG; one tab stop per chart, Left and Right read each point, the tooltip shows on hover and on focus.

```js
const c = hourlyChart({ hours, lastWeek, mer, goal: 2.5, breakEven: 1.8, now: 14, lastLabel: 'Last Sun, Nov 22', title: 'Sales by hour' });
// hours / lastWeek / mer: 24 values each (null where not reached or meaningless). Legend toggles switch the MER and
// last-week lines; c.setLines({ mer: false }); promo: true = all lines on, glow up (#/design?promo=1)
lineArea({ series: [{ label: '2026-11-21', value }], compare: [...], goal, goalLabel, format: 'money', compareLabel: 'Nov 14 to 20' })
barsChart({ series, lit: series.length - 1, goal, goalLabel: 'Plan pace $13.3K a day', format: 'money' })
spark(values, { ghost, goal, goalLabel, label })
bullet({ value: 2.77, goal: 2.5, breakEven: 1.8, max: 4, label: 'Store MER' })
splitBar({ rows: [{ id: 'meta', label: 'Meta', value: 3640 }, ...], format: 'money', label: 'Ad spend by source' })
sourceColor('meta')  // 'var(--src-meta)'; meta, google, tiktok, amazon, email, direct, other; orange is never a source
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

Customize: drag by the handle (follows the pointer 1:1), or focus the handle: arrows move, + and - resize (S, M, L,
wide), Delete removes. Add tile (catalog with search), Custom tile (data point + shape + name), Add section (rename
in place), Reset. Saved per person and brand under `tiles:<id>:<brand>`. Reduced motion drops the settle slide.

## Data table (`table.js`)

`dataTable(spec)` as before (sticky head, sticky first column, sort, column picker per table, tree rows, totals row,
keyboard grid) plus saved views (`spec.id` set: Views menu to name, save, switch, delete; per person) and a phone
"Scroll for more" hint. Check a totals row with `addsUp(rows, total, ['spend', 'sales'])` from `layout.js` before you
draw it; never sum a ratio column.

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
