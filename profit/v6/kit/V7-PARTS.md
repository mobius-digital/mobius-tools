# v7 parts: what to reuse when you rebuild a page

The design system is `profit/DESIGN.md` (locked 2026-12-05). This file says where each part lives in code, so every
page session builds from the same parts instead of drawing its own. Everything sits behind the v7 switch
(`html[data-look="v7"]`, `?v7=1`, look.js). v6 pages are untouched.

## Files

| File | What it holds |
|---|---|
| `v7-system.css` | 1. tokens (light and Charcoal dark; the v6 token names are mapped onto them, so pages not rebuilt yet already wear the colors, radii and shadows). 2. the shell (rail, chip bar, phone bar). 3. the parts below. 4. Home only. |
| `kit/v7.js` | the parts, as functions that return DOM nodes. No data reads, no writes. |
| `shell.js` | v7 only: rail labels as tooltips (`data-label`), the light / dark switch in the rail foot (`modeButton`), the Store scope chip (`scopeChip`, page control id `'scope'`), the Refresh chip that says "Updated 10:58 AM". |
| `pages/home/v7.js` | the first page built on all of it. Read it as the worked example. |
| `kit/v7-dom.js` | `h` and `ic`, the two DOM helpers the parts use, with no app state (so the kit sheet runs on its own). |
| `pages/kit/` | the kit sheet: every part in light and Charcoal side by side on a real data snapshot (`data.js`). In the app at `#/kit` (v7, owner), standalone at `kit.html`, published at https://claude.ai/artifact/HMLpRoBkdpszcaTFtBJy7H. Add any new shared part here first. |

## Rules that come with the parts

- Put the page in a root with class `l7`. Cards go in a column with `gap: var(--gap)` (24px, 16px on a phone).
- One main chart per full-width card. Never two charts side by side. Nothing squished.
- Surfaces nest one level: a card holds tiles or wells. Never a card inside a card.
- Every number says its window (`win` on `card` and `tile`), and every number is touchable (`onClick` opens
  `metricPop`).
- Color has four jobs only: ember (the AI card (`AI_NAME`), the best bar, the primary button), good, bad, and the platform marks.
- Say ROAS and MER. MER is online store sales over all ad spend; with Amazon or TikTok Shop added through Store scope,
  say "MER incl. Amazon" and give no verdict.
- Attribution is Triple Whale (the picked model, `modelLabel(model.id)`); spend and delivery are each platform's own.
- The product name comes from `config.js` (`APP_NAME`, `AI_NAME`). tests/public.mjs fails on the bare word anywhere else.
- No em dashes, no exclamation marks, no Title Case, American English.

## The parts (`kit/v7.js`)

| Part | Use |
|---|---|
| `card({ title, win, answer, ai, cls })` | The card: t3 title, the window pill, a one-line answer. Append the body. `ai: true` gives the ember rim and aura. |
| `tile({ label, value, fmt, text, win, sub, onClick })` | A tile with a t4 number. `fmt` formats the value (it counts up once). `text` instead of value for words. |
| `well(cls, ...kids)` | The sunk surface for a chart or a stack bar. Sunk is only for wells; buttons are raised. |
| `stateChip(tone, text)` | `'good'`, `'bad'` or null. Always words plus an icon, never color alone. |
| `btn(label, { kind, icon, onClick })` | Raised pill button. `kind: 'yes'` is the ember primary, `'ico'` is a 44px round icon button. |
| `fig(value, fmt)` | A display number that counts up once when it comes into view. |
| `rise(el, i)` | The element rises once when it comes into view; adds `.in`, which grows bars and gauges inside. |
| `heroPanel({ kids, glass, chips })` | The glow panel (once per page): drifting ember lobes, grain, light or Charcoal recipe. |
| `glass({ switcher, value, ok, fill, ticks })` | The frosted glass pinned 8px outside the hero corner: one metric the person picks, with goal and break-even ticks. Under 1000px the page shows `.l7-gchips` instead. |
| `heroLine({ cur, prev, fmt, from, to, legend })` | This period against the last, scrub (pointer, finger, arrow keys) for a crosshair and the tooltip. |
| `barChart({ points, axis, legend, inWell, onPick, height })` | Bars that brighten and never lift; others dim on hover; ember on the best with a flag; dashed outline for the period before (14 bars or fewer); quiet y-axis with 3 lines; touch scrub; a click pins the bar and calls `onPick`. `points[i].next` draws a dashed future bar. |
| `showTip(x, y, { t, v, s })` / `hideTip()` | The one chart tooltip, beside the point, instant. Use it for any custom chart. |
| `niceTop(v)` | A round axis top above the highest value. |
| `menu(anchor, { title, note, items })` | One popover pick list (`menuitemradio`, checked mark, `soon` pill). |
| `sheet7({ title, body, wide })` | Side panel on a desk, bottom sheet on a phone with a bending grabber, rubber band and flick to close. Escape and the scrim close it; focus goes back. |
| `metricPop({ title, value, win, rows, text, actions })` | The metric pop-up: the number, its window, its parts as rows, a plain read. |
| `cardLibrary({ groups, onAdd, onRemove })` | "Add a card": grouped (Store, Ads per platform, Customers, Email and SMS, Creative, Creators), searchable, small previews, `soon` items disabled. |
| `aiCard({ moves, head, read, none })` | the AI card (`AI_NAME`): ember rim and aura, the ring mark (never a sparkle), "Suggested by the AI card (`AI_NAME`)" and what it read, the reason in numbers, the worth pill, Yes / Not now / Why, progress pips, a done state. Wire Yes and Not now to `pages/ads/act.js` `sayYes` / `sayNo` so every move goes through the Meta check and the decision log. Show worth only when the call carries a real number. |
| `chip(label, { on, icon, count, disabled, onClick, menu })` | Filter chip: raised, `on` is an ink fill, `menu` adds the chevron and `aria-haspopup`. |
| `seg({ items, value, onChange, label })` | Segmented control: sunk track, raised thumb. For two to four views of the same thing. |
| `tabs7({ items, value, onChange })` | Tabs with a sliding ink line, for sections of a page. |
| `table7({ cols, rows, total, sortKey, sortDir, onRow, density })` | The table (DESIGN 5d): real `<table>`, sortable headers, numbers right, sticky head and totals row, 44 or 32px rows, stacked rows on a phone (`keep` marks the columns a phone shows). Status cells carry an arrow and a word. |
| `lineChart(opts)` | `heroLine` inside a card: this period solid ember, the one before dashed, scrub for the tooltip. |
| `stackBar({ parts, fmt, label })` | One total split in parts, colored by channel (`--meta`, `--email`, `--direct`...), legend under it. |
| `donut({ parts, fmt, center })` | Share of a total, five slices or fewer, the total in the middle. |
| `funnel({ steps, fmt })` | Each step as a share of the first, the step rate under it, the biggest drop named in words. |
| `heatmap({ rows, cols, cells, fmt, tip })` | Calm grey, busy ember 40%, peak ember, a dashed ring for no data. Never scrolls sideways. |
| `spark({ points, fmt, label })` | The one small chart a tile may hold. |
| `stateBox({ kind, title, text, action, onAction })` | The states (DESIGN 5e): `empty`, `filtered`, `error` (with Retry), `noaccess`. |
| `skeleton7(shape)` / `loading7(host, promise, draw, shape)` | Loading shaped like the card (`bars`, `tiles`, `rows`, `line`), shown only after 300ms. |
| `staleTag(when)` / `relTime(when)` | "Updated 14 min ago" near now, the exact time on hover. |
| `toast7({ text, undo, ms })` | From the bottom edge, `role=status`, 4s or more, paused on hover, swipe away, Undo. Never for an error that needs action. |
| `RANGES` / `dateMenu(anchor, { value, onPick, onCustom, compare, today, first })` | The one date range menu (Today to Year to date, then Custom range), with the comparison line. |
| `customRange({ from, to, today, first, onApply })` | Custom range: two date fields in a sheet, checked on leave and on Apply (no end before the start, nothing after today). |
| `field({ label, type, value, hint, options, disabled, why, validate })` | A form field (DESIGN 5f): label above, hint, error under it with `role=alert`, checked when the field is left, `select` with options, disabled says why. 16px on a phone. |
| `withTable(chart, { cols, rows, total })` | The Chart / Table switch every chart carries (DESIGN 5g). The table is a compact `table7`, built only when asked for. |
| `channelLines({ series, labels, fmt, axis })` | One line per channel (Meta, Google, Email, Amazon `--amz`, TikTok Shop `--tts`), one y-axis, a legend, one crosshair naming every channel. |
| `STATES` / `stateParam()` / `byState(draw, states)` | `?state=empty` (filtered, loading, stale, error, noaccess) in the address makes a card show that state, for review. |

Charts grow on their own the first time they come into view (`barChart` and `glass` call `rise` on themselves), so a
card never needs `rise` for its bars to appear. Floating parts (tooltip, menu, sheet, toast) take the mode of the pane
they were opened from, so a Charcoal card inside a light page opens Charcoal pop-ups.

## Tokens you will want

`--t1..--t6` (12, 14, 18, 28, 44, clamp 64 to 104), `--r1` 32 card / `--r2` 20 tile / `--r3` 12 inner / `--pill`,
`--sh-card`, `--sh-tile`, `--sh-sunk`, `--ease-out`, `--ease-slide`, `--spring` (no overshoot), `--d-press` 100ms,
`--d-fast` 180ms / `--d-fast-out` 126ms, `--d-sheet` 260ms / `--d-sheet-out` 182ms, `--d-grow` 900ms. Colors: `--ink`,
`--ink-2`, `--muted`, `--surface`, `--surface-b`, `--tile-a/b`, `--sunk`, `--ember`, `--ember-hi`, `--ember-lo`, `--good`,
`--bad`, platform marks `--meta`, `--google`, `--email`, `--direct` (slate), `--amz` (gold), `--tts` (pink).

## Modes

Light and Charcoal follow the system until the person presses the sun / moon in the rail foot (theme.js setting
`theme`, first paint `lx6_theme`, mirrored under `pf_theme`). One element can carry a mode of its own with `.l7-light` or
`.l7-dark` (the kit sheet does this). Any token built from other tokens (the `--sh-*` shadows) is declared again on
those classes, because a `var()` inside a custom property resolves where it is declared. A new composite token needs the
same.

## Motion (crisp)

Press = scale(.97) in 100ms (rows .985). Hover brightens, never lifts. Menus and pop-ups grow from their trigger from
.95, 180ms in and 126ms out; sheets 260 / 182. Cards are visible in their first paint; only bars and gauges grow in, once.
Reduced motion keeps press as a tint and lands numbers final; reduced transparency makes the glass solid; the glass never
tilts.
