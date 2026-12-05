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

## Rules that come with the parts

- Put the page in a root with class `l7`. Cards go in a column with `gap: var(--gap)` (24px, 16px on a phone).
- One main chart per full-width card. Never two charts side by side. Nothing squished.
- Surfaces nest one level: a card holds tiles or wells. Never a card inside a card.
- Every number says its window (`win` on `card` and `tile`), and every number is touchable (`onClick` opens
  `metricPop`).
- Color has four jobs only: ember (Locus AI, the best bar, the primary button), good, bad, and the platform marks.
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
| `aiCard({ moves, head, read, none })` | Locus AI: ember rim and aura, the ring mark (never a sparkle), "Suggested by Locus AI" and what it read, the reason in numbers, the worth pill, Yes / Not now / Why, progress pips, a done state. Wire Yes and Not now to `pages/ads/act.js` `sayYes` / `sayNo` so every move goes through the Meta check and the decision log. Show worth only when the call carries a real number. |

## Tokens you will want

`--t1..--t6` (12, 14, 18, 28, 44, clamp 64 to 104), `--r1` 32 card / `--r2` 20 tile / `--r3` 12 inner / `--pill`,
`--sh-card`, `--sh-tile`, `--sh-tile-up`, `--sh-sunk`, `--ease-out`, `--ease-slide`, `--spring`, `--d-press` 100ms,
`--d-fast` 160ms, `--d-land` 460ms, `--d-grow` 900ms. Colors: `--ink`, `--ink-2`, `--muted`, `--surface`,
`--surface-b`, `--tile-a/b`, `--sunk`, `--ember`, `--ember-hi`, `--ember-lo`, `--good`, `--bad`, platform marks
`--meta`, `--google`, `--email`, `--direct`, `--amz`, `--tts`.

## Theme

Light and Charcoal dark follow the system until the person presses the sun / moon in the rail foot. The pick is saved
through theme.js (setting `theme`, first paint `lx6_theme`) and mirrored under `pf_theme`.

## Motion

Press = scale(.96) in 100ms. Arrivals rise once. Numbers count once. Reduced motion (system or `html.still`) turns
every transition off and lands everything final.
