# The Locus look, round 3: a modern SaaS look that is not flat

Written 2026-11-24 for Cole's feedback on the first mocks ("it can look really flat whenever colors are just really plain").

Files in this folder:

- `saas-look.md` this report
- `saas-look.css` the whole spec as one plain CSS file (same text as section 6 below)
- `saas-look-demo.html` one page that uses every part (open it in a browser; the Dark button flips the theme; add `#cobalt` to the address to see accent direction A)
- `saas-look-light.png`, `saas-look-dark.png`, `saas-look-cobalt.png`, `saas-look-cobalt-dark.png` screenshots of that demo, taken with headless Edge at 1280 wide

The numbers in the demo are made up ("Demo brand"). No client data is in it.

## 1. The answer

1. **The first mocks are flat because they have no depth at all.** All 14 mock files contain zero `box-shadow` rules (counted with grep over `docs/locus-audit-2026-11-23/mocks/project/*.dc.html`). They are white boxes with a 1px grey line on a near-white page, one blue (`#1D4ED8`, 13 uses in `LiveNow.dc.html`) and grey text (`#5B6472`, 59 uses in the same file).
2. **The live app already has half of the fix, and the mocks threw it away.** `profit/lx.css:690-715` is a "v5 look" block from 2026-10-21 written after the same complaint ("it doesn't look modern, futuristic, like a professional SaaS", `profit/lx.css:692`). It already has a two-layer card shadow (`lx.css:705`), a hover lift on tiles (`lx.css:722-723`), tabular numbers (`lx.css:727`) and dashed chart grids (`lx.css:748`). The count-up and the skeletons also exist (`profit/polish.js:4`, `profit/polish.js:58-61`, `profit/v2.css:929-930`). So this is a tightening of what exists plus applying it to the new mocks, not a new design system.
3. **Depth comes from five small things used together**, not from one effect: three surface levels, soft shadows in two or three layers, a hairline plus a lit top edge, one accent used as a faint wash, and charts whose fill fades to nothing. Sections 3 and 6 give the exact values.
4. **Accent pick: direction B, "Ink and Sky".** Buttons are near-black with a bevel, and one blue (`#1583C7`, a deeper cut of the Mobius logo blue `#62BDEA` at `profit/index.html:73`) is kept for data, focus and selection. Reason in section 5. Direction A (the cobalt the app uses today, `#2F62D9` at `profit/v2.css:29`) is fully specified too, and both are in the screenshots so Cole can choose by eye. This pick is taste, not a measured result.
5. **Font: stay on Inter.** It is already loaded (`profit/index.html:29`) and already set with tabular figures (`profit/v2.css:539`). Reason in section 4.

## 2. What was checked, and what was not

Read in the repo: `profit/lx.css` (all token lines, the v5 block), `profit/v2.css` token blocks (lines 7-35, 523-552, 794-800), `profit/index.html` lines 22-93, `profit/polish.js`, `profit/icons.js`, `profit/accent.js` headers, the mock files (counts only, not every line), `welltv.md`, `round2/welltv-x.md`, `round2/welltv-public.md`.

Web sources that were opened and read today:

| Product | Source | What it gave |
|---|---|---|
| Shopify admin (Polaris) | https://raw.githubusercontent.com/Shopify/polaris/main/polaris-tokens/src/themes/base/shadow.ts | Exact shadow, bevel and button values |
| Linear | https://linear.app/now/how-we-redesigned-the-linear-ui | How they theme and layer surfaces, Inter Display for headings |
| Vercel (Geist) | https://vercel.com/geist/materials | Named surface levels and radii |
| Stripe | https://stripe.com/blog/accessible-color-systems | Colour contrast method |
| Radix Colors | https://www.radix-ui.com/colors/docs/palette-composition/understanding-the-scale | What each step of a colour scale is for |
| Inter | https://rsms.me/inter/ | Tabular numbers, display cut |
| Klaviyo | https://community.klaviyo.com/product-updates-and-announcements-51/help-shape-the-future-look-of-klaviyo-design-feedback-needed-19086 | Their design lead asking users about a visual refresh (March 12, 2026) and what users said |

Not checked, said plainly:

- **I did not open live screenshots of Linear, Stripe, Vercel, Attio, Mercury, Ramp, Polar, Triple Whale, Northbeam or Klaviyo in this pass.** Where this report describes how one of them looks without a link, it is from memory and is marked "from memory".
- **Triple Whale:** their "new look" post (https://www.triplewhale.com/blog/new-look) and help article returned an error when fetched (403). I only have the search summary, which says the redesign was about less clutter, a new colour palette and simpler navigation, and that you can chat with Moby from the Summary and Attribution pages. Treat as unverified.
- **Polar Analytics:** only the search summary of their help article (https://intercom.help/polar-app/en/articles/13017453-ask-polar-2-0): Ask Polar is opened from the top bar and returns a chart or table. No visual detail was confirmed.
- **Attio, Mercury, Ramp, Northbeam:** no official design write-up was found. The pages that came up are third-party guesses at their tokens and they disagree with each other (for example one says Ramp uses Inter, another says Lausanne). I used none of their values.
- **Polaris guidance pages** (polaris.shopify.com) now redirect to shopify.dev, so the "which component gets which shadow" guidance is from a search summary only. The token values themselves were read from Shopify's GitHub file above.
- **Vercel's exact shadow CSS** is not on the page that was read; only the level names and radii are.
- **WelLTV:** its colours and shadows were not measured. The audit notes describe its layout and words (`round2/welltv-public.md:206-212`), and one visual fact: small green group labels (`round2/welltv-x.md:21`) and a green outline on the brand switcher (`welltv.md:56`).
- The contrast numbers in section 4 were computed with a script (WCAG formula) on the hex values. They were not tested with a screen reader or on a real phone.
- The demo was rendered in Edge only. Safari and Firefox were not tested. `color-mix()` and `backdrop-filter` are used; the live app already uses `color-mix()` (`profit/lx.css:707`), so that is not a new risk.

## 3. What actually creates depth (and where each idea comes from)

### 3.1 Three surface levels, in order

Page, card, raised. Each one is a step lighter or a step more lifted than the one behind it, and nothing skips a step.

- Vercel names exactly this: four "surface" presets from "Everyday use" to "Further raised", and four "floating" ones from tooltip ("Lightest shadow") to fullscreen ("Biggest lift") (https://vercel.com/geist/materials).
- Linear rebuilt its themes so one system can "deal with different elevations for our surfaces", listing background, panels, dialogs and modals (https://linear.app/now/how-we-redesigned-the-linear-ui).
- Radix gives the same ladder for colour: step 1 app background, step 2 subtle background, step 3 component background, step 4 hovered, step 5 selected, step 6 soft borders (https://www.radix-ui.com/colors/docs/palette-composition/understanding-the-scale).

For Locus: the page and the menu share one grey (`--bg`), cards are white (`--surface`), and one thing per page may be raised (`--surface-raised` with the level 2 shadow). In the demo the raised thing is the Suggestions box.

The app already learned this once: the comment at `profit/index.html:67-69` says the page was made a shade deeper "so white cards and ruled sections actually separate from it. Flatness was the real complaint, not temperature."

### 3.2 Soft shadows in layers, never one hard one

A single `0 2px 8px rgba(0,0,0,.2)` looks like 2015. Current products stack a tight, faint shadow (contact) with a wide, soft, negative-spread one (ambient).

- Shopify's real values show the shape: `shadow-300` is `0px 4px 6px -2px rgba(26, 26, 26, 0.20)`, `shadow-400` is `0px 8px 16px -4px rgba(26, 26, 26, 0.22)`. Note the negative spread, and that the colour is a near-black `26,26,26`, not pure black (Polaris `shadow.ts`, link above).
- Locus today uses the same shape in `--v5-sh` and `--v5-sh-hi` (`profit/lx.css:705-706`), tinted `rgba(16,24,40,...)`.

The spec keeps that tint and defines exactly three levels (`--sh-1`, `--sh-2`, `--sh-3`). Three is the limit on purpose: card, raised or hovered, floating.

### 3.3 A hairline plus a lit top edge

This is the detail that most separates "premium" from "flat", and the mocks have none of it.

- Shopify calls it a bevel: `shadow-bevel-100` is four 1px inset shadows, dark on the sides and bottom and a light one on top (`0px 1px 0px 0px rgba(204, 204, 204, 0.5) inset`). Their primary button stacks a dark outer ring with `0px 0.5px 0px 1.5px rgba(255, 255, 255, 0.25) inset`, a light inner top edge (Polaris `shadow.ts`).
- Locus already does this in the dark theme only: `0 1px 0 rgba(255,255,255,.04) inset` (`profit/lx.css:712`).

The spec uses see-through hairlines (`rgba(16,24,40,.08)`, the same idea as `profit/v2.css:525`) so a border looks right on any surface, and adds `--hl`, the inner top highlight, to buttons, the active menu item and (in the dark theme) every card.

### 3.4 One restrained accent, used as a wash

The accent appears in four places only: the chart line, the focus ring, the icon of the active menu item, and a faint tint behind a selected row or the AI box. The raised card can carry `--wash`, a corner glow of the accent at 7% (10% in the dark theme) that fades out by 60% of the card. That is what makes the Suggestions box in the demo feel "lit" without a gradient you can name.

Klaviyo's own users back the restraint. Asked by Klaviyo's design lead what to change, one replier wanted neutral dark greys because coloured UI competes with the creative work, while another called the current look "Clinical, Dry & High-Profile" and wanted more colour (Klaviyo community thread, link above). Both are right, and the wash answers both: neutral chrome, a little warmth where the eye should go. In Locus the ad thumbnails are the colour.

### 3.5 Charts: fade, round, soften

- Area under a line fades from 22% of the accent to 0% (`.lk-fade-a`, `.lk-fade-b`).
- Lines are 2px with round caps and joins. The comparison period is a thin dashed grey line, never a second colour.
- Grid lines are dashed hairlines (`2 4`), horizontal only. Axis text is 11px in the faintest text colour. No box around the plot. The app already does the dashed grid (`profit/lx.css:748`).
- Bars get 4px rounded tops and one hue. Good or bad is said with a pill or a word, not by turning bars red and green (this rule is already written at `profit/lx.css:697-698`).
- The last point gets a small ring so the eye lands on "now".
- Under the chart, one sentence that reads it, with the numbers bold. This is the WelLTV pattern Cole asked for (`round2/welltv-public.md:209`: "Every chart ends in one sentence that says the answer with the numbers bold").

One thing to dial down from today: `--v5-glow` puts a coloured glow under chart lines, at 55% strength in the dark theme (`profit/lx.css:709`, `profit/lx.css:714`). That is the start of "neon". The spec drops the glow. This is my judgement; it has not been shown to Cole side by side.

### 3.6 Numbers

- Tabular figures everywhere a number can change or sits in a column. Inter's page: "Fixed-width numbers are useful for tabular data, where comparing columns across rows is desired", and its tabular set has "the same width across all weights" (https://rsms.me/inter/). This is also what stops a count-up from jittering.
- Big numbers are 600 weight with tight tracking (`-0.03em` at 28px). Labels are 12px, 500 weight, muted. The number leads, the label is quiet. Already the rule at `profit/lx.css:726-727`.
- Right-align number columns in tables.

### 3.7 Small motion

Four motions, all short, all skipped when the person has "reduce motion" on:

| Motion | Value | Exists today? |
|---|---|---|
| Hover lift on a clickable tile | up 1px, shadow level 1 to 2, 160ms | Yes, `profit/lx.css:722-723` |
| Button press | down 1px, shadow flattens, 120ms | Not checked in the live buttons |
| Count-up on headline numbers, first view only | about 600ms | Yes, `profit/polish.js:58-61` |
| Skeleton shimmer in the shape of the page | 1.4s loop | Yes, `profit/v2.css:929-930` |
| Chart line draws in once | 700ms | No. New (`.lk-draw`) |
| Cards rise in, 40ms apart | 240ms, 6px | Page-level version exists, `profit/v2.css:542-543` |

No bounce, no spring, nothing that loops except the skeleton and the small "Live" dot.

### 3.8 Icons in the menu

The app already has one icon set: Lucide, outlined, drawn at 1.5 stroke (`profit/icons.js:1-8`, `profit/v2.css:547`). The mocks should use it. Rules: 18px, muted grey by default, darker on hover, accent colour only on the active item. Platform groups (Meta, Google, TikTok, Amazon) get a small coloured square beside the group label, using the platform colours the app already defines (`profit/v2.css:17`). That answers "is Live now Meta or Google?" at a glance: every item sits under a platform label with its own dot. For the real build, `window.logo('meta', 32)` already draws a platform logo tile (`profit/icons.js:6`), which is better than a dot where there is room.

### 3.9 Two themes

Both are specified. Two rules make the dark one work:

1. In the dark, shadows barely show, so lift comes from a **lighter surface and a lit top edge**. Each dark card has a faint white gradient over its top 120px and an inset top highlight. The app already does this (`profit/lx.css:712`, `profit/lx.css:720`).
2. The dark page is `#0E0F12`, not pure black, and text is `#F3F4F6`, not pure white.

Today Locus defaults to dark (`profit/index.html:6368` falls back to `'dark'`). The first mocks were all light. The spec treats light as the default because that is what Cole reviewed, but that is a choice for Cole, not something this report decides.

## 4. The token set

All of this is in `saas-look.css` sections 1 to 1d. Token names match `profit/v2.css` where a token already exists, so the developer overrides values instead of renaming things.

### Colours

| Token | Light | Dark | Used for |
|---|---|---|---|
| `--bg-sunk` | `#ECEEF2` | `#0A0B0D` | Wells: thumbnails, bar tracks, inputs |
| `--bg` | `#F3F4F7` | `#0E0F12` | Page and menu rail |
| `--surface` | `#FFFFFF` | `#16171B` | Card |
| `--surface-2` | `#F6F7F9` | `#1F2026` | Hover fill, quiet pill |
| `--surface-raised` | `#FFFFFF` | `#1C1D22` | Raised card, menu, tooltip |
| `--ink` | `#101218` | `#F3F4F6` | Main text, numbers |
| `--ink-2` | `#3D4350` | `#B6BAC4` | Body text |
| `--muted` | `#667085` | `#8B909C` | Labels |
| `--faint` | `#98A0AE` | `#5F6470` | Axis text, group labels (not for body text) |
| `--line` | `rgba(16,24,40,.08)` | `rgba(255,255,255,.08)` | Hairline |
| `--line-strong` | `rgba(16,24,40,.14)` | `rgba(255,255,255,.14)` | Button edge, table head rule |
| `--good` / `--good-bg` | `#16794A` / `#E7F4EC` | `#5FD292` / 14% tint | Unchanged from `profit/v2.css:528` and `:13` |
| `--warn` / `--warn-bg` | `#946200` / `#FBF1DC` | `#EBBF63` / 14% tint | Unchanged |
| `--bad` / `--bad-bg` | `#B4362A` / `#FBEAE7` | `#F09182` / 14% tint | Unchanged |

Contrast, computed (WCAG ratio; 4.5 is the pass line for small text, 3 for graphics):

| Pair | Light | Dark |
|---|---|---|
| `--ink` on card | 18.7 | 16.3 |
| `--ink-2` on card | 9.9 | 9.2 |
| `--muted` on card | 5.0 | 5.6 |
| `--muted` on page | 4.5 | 6.0 |
| `--faint` on card | 2.6 (decoration only) | 3.0 (decoration only) |
| good, warn, bad text on its own tint | 4.8, 4.7, 5.2 | 9.5, 10.4, 7.7 (on card) |

`--faint` fails for body text in both themes. Use it only for axis ticks, group labels and placeholder text. The table header in the spec uses `--muted`, not `--faint`. (Today's table header uses `--faint` at `profit/lx.css:753`; worth changing.)

### Shadows (the 3 levels, exact)

Light:

```css
--sh-1: 0 1px 1px rgba(16,24,40,.04), 0 2px 4px -1px rgba(16,24,40,.06);
--sh-2: 0 1px 2px rgba(16,24,40,.05), 0 4px 10px -2px rgba(16,24,40,.08), 0 12px 24px -8px rgba(16,24,40,.08);
--sh-3: 0 2px 4px rgba(16,24,40,.06), 0 12px 28px -6px rgba(16,24,40,.14), 0 32px 64px -16px rgba(16,24,40,.18);
--hl:   inset 0 1px 0 rgba(255,255,255,.9);
```

Dark:

```css
--sh-1: inset 0 1px 0 rgba(255,255,255,.05), 0 1px 2px rgba(0,0,0,.4);
--sh-2: inset 0 1px 0 rgba(255,255,255,.07), 0 2px 4px rgba(0,0,0,.4), 0 12px 24px -8px rgba(0,0,0,.55);
--sh-3: inset 0 1px 0 rgba(255,255,255,.08), 0 4px 8px rgba(0,0,0,.45), 0 24px 56px -12px rgba(0,0,0,.7);
--hl:   inset 0 1px 0 rgba(255,255,255,.06);
```

| Level | Goes on |
|---|---|
| `--sh-1` | Every card, tile, chart, the active menu item |
| `--sh-2` | A hovered tile, the one raised card on a page |
| `--sh-3` | Things that float over the page: menus, tooltips, the AI answer panel, side panel |

These replace `--v5-sh` (`lx.css:705`), `--v5-sh-hi` (`lx.css:706`), `--sh-lift` (`v2.css:797`) and `--sh-pop` (`v2.css:537`). Four names for three jobs today.

### Radii, spacing, type

| Group | Values |
|---|---|
| Radii | `--r-xs:4px` `--r-sm:6px` `--r-md:8px` `--r-lg:12px` `--r-xl:16px` `--r-pill:999px`. Cards 12, buttons and menu items 8, pills full. Today `--r-md` is 6 and `--r-lg` is 8 (`profit/lx.css:20`) with a separate `--v5-r:12px` for cards (`lx.css:704`); this folds them into one scale. |
| Spacing | 4, 8, 12, 16, 20, 24, 32, 40, 48 (`--sp-1` to `--sp-12`). Card padding 20 by 24. Gap between cards 16 to 20. |
| Type scale | 11 micro, 12 meta, 13 table cell, 14 body, 15 card title, 22 page title, 28 tile number, 40 hero number. Same as `profit/lx.css:22` except the tile number moves from 22 to 28, which the v5 block already does (`lx.css:727`). |
| Weights | 400 body, 500 labels and menu, 550 buttons and pills, 600 titles and numbers. Nothing heavier than 600 inside the app. |
| Tracking | `-0.003em` body (as today, `v2.css:539`), `-0.01em` titles, `-0.03em` big numbers. |
| Controls | 32px high buttons and inputs, 34px menu rows, 44px table rows, 56px top bar. |
| Motion | 120ms (press, hover colour), 160ms (lift), 240ms (enter). One easing: `cubic-bezier(.2,.7,.2,1)`. |

### Font: Inter, and why

Keep Inter for everything.

- It is already loaded and set up: `profit/index.html:29` loads Inter 400 to 700, `profit/v2.css:23` makes it the app font, `profit/v2.css:539` turns on tabular figures and two cleaner letter shapes (`"tnum" 1,"cv11" 1,"ss01" 1`). No new download, no layout shift.
- The numbers are the reason. Inter's tabular digits keep one width across every weight (https://rsms.me/inter/), so a bold total lines up over regular rows and count-ups do not wobble.
- Linear, the product most people mean by "modern SaaS look", uses Inter for text and "Inter Display to add more expression to our headings" (https://linear.app/now/how-we-redesigned-the-linear-ui).
- A new typeface would be the most visible change for the least gain. The flatness is surfaces and shadows, not letters.

Optional, not required: the page title could use Inter's display cut for a little more character. Inter's own page describes an optical size range from "text" to "display". I did not check whether the Google Fonts copy the app loads exposes that. The serif accent word in page titles (`profit/accent.js:1-6`) is untouched by this spec.

## 5. Two accent directions

Both are complete in the CSS. Switch with `data-accent="cobalt"` on `<html>`.

| | A. Cobalt | B. Ink and Sky (the pick) |
|---|---|---|
| Idea | One blue does everything: buttons, links, charts | Buttons are near-black. One blue is kept for data, focus and selection |
| Accent, light | `#2F62D9` | `#1583C7` |
| Accent text, light | `#2552BF` | `#0B5E94` |
| Wash, light | `#EEF3FD` | `#E9F4FB` |
| Wash border, light | `#C9D7F7` | `#B6DCF2` |
| Primary button, light | `#3D6FE3` to `#2A59CB`, white text | `#2B2E37` to `#16181D`, white text |
| Accent, dark | `#8FB3FF` | `#5CC0F2` |
| Accent text, dark | `#A9C4FF` | `#8AD3F7` |
| Primary button, dark | `#9DBDFF` to `#7AA2F5`, dark text | `#FFFFFF` to `#D5D8DF`, dark text |
| Contrast, accent on white | 5.4 | 4.1 (fine for lines and icons, not for text) |
| Contrast, accent text on its wash | 6.2 | 6.2 |
| Contrast, button text | 5.4 | 13.6 to 17.8 |
| Where it comes from | Today's app, `profit/v2.css:10` and `:29` | The Mobius logo blue `#62BDEA` (`profit/index.html:73`) made deep enough to draw with. The logo blue itself is only 2.1 on white, so it cannot be used as is |
| Screenshot | `saas-look-cobalt.png`, `saas-look-cobalt-dark.png` | `saas-look-light.png`, `saas-look-dark.png` |

**I would pick B for an agency tool that brand owners also open.** Reasons:

1. **The ads are the colour.** Locus pages are full of client creative and client logos. Neutral buttons let those carry the colour, and one blue is left to mean "this is the data line" or "this is selected". A Klaviyo user asked for exactly this, arguing coloured UI competes with the creative (Klaviyo thread, section 2).
2. **Cobalt collides with Meta.** Cole wants the platforms clearly separated. The app's Meta colour is a blue, `#5B8DEF` (`profit/v2.css:17`), very close to cobalt `#2F62D9`. With direction A, every primary button on a Google or Amazon page looks "Meta coloured". With B, buttons are ink and the only blues on a page are the data line and the Meta dot.
3. **The bevel reads best on a dark button.** The lit top edge that Shopify uses on its primary button (`shadow-button-primary` in Polaris `shadow.ts`, a near-black button with a light inner edge) is the single strongest "this is a real product" cue, and it shows far more on ink than on blue.
4. **It is Mobius's own blue**, not the default SaaS blue. The first mocks' `#1D4ED8` is the stock blue that every template ships with.

What argues for A: it is what the live app uses now, so nothing changes for the team, and blue buttons are the most familiar "click me" signal. If Cole prefers A after seeing both screenshots, nothing else in this spec changes.

One caution on B: sky blue `#1583C7` sits between the Meta blue and the TikTok teal (`#27A392`, `v2.css:17`) on the colour wheel. It is told apart by use (lines and selection, never a platform dot), not by hue alone. If that turns out to confuse, the fix is to show platforms with their real logos (`window.logo`, `profit/icons.js:6`) and not with dots.

## 6. Exact CSS

This is `saas-look.css`, complete. Classes are prefixed `lk-` so they cannot clash with the live app. The table after the code says which live class each one maps to.

```css
/* ==========================================================================
   LOCUS LOOK, round 3 (2026-11-24). Spec: saas-look.md, demo: saas-look-demo.html.
   Plain CSS, no build step. Token names match profit/v2.css where a token already exists.
   New tokens: --bg-sunk, --surface-raised, --sh-1/2/3, --hl, --btn-*, --sp-*, --wash.
   Light is the default here; dark is [data-theme="dark"]. No em dashes.
   ========================================================================== */

/* ---------- 1. tokens: light ---------- */
:root,:root[data-theme="light"]{
  color-scheme:light;
  /* surfaces, back to front: sunk < page < card < raised */
  --bg-sunk:#ECEEF2;          /* wells: table head, chart track, input */
  --bg:#F3F4F7;               /* the page and the menu rail */
  --surface:#FFFFFF;          /* card */
  --surface-2:#F6F7F9;        /* hover fill, inner panel */
  --surface-raised:#FFFFFF;   /* raised card, menu, tooltip (the shadow does the lifting) */
  /* text */
  --ink:#101218; --ink-2:#3D4350; --muted:#667085; --faint:#98A0AE;
  /* hairlines: see-through, so they sit right on any surface */
  --line:rgba(16,24,40,.08); --line-strong:rgba(16,24,40,.14);
  /* accent, direction B "Ink and Sky" (the pick). Direction A values are in section 1c. */
  --brand:#1583C7;            /* chart line, focus ring, active icon */
  --brand-ink:#0B5E94;        /* accent text and links */
  --brand-soft:#E9F4FB;       /* tinted wash behind a selected thing */
  --brand-line:#B6DCF2;       /* border on a washed thing */
  --brand-rgb:21,131,199;
  /* primary button: ink, not accent */
  --btn-a:#2B2E37; --btn-b:#16181D; --btn-ink:#FFFFFF; --btn-edge:#0C0D10;
  /* judgement */
  --good:#16794A; --good-bg:#E7F4EC; --warn:#946200; --warn-bg:#FBF1DC; --bad:#B4362A; --bad-bg:#FBEAE7;
  /* platforms: a dot or a logo tile only, never a wash or a button */
  --c-meta:#5B8DEF; --c-google:#B5761A; --c-tiktok:#27A392; --c-amazon:#E3653D; --c-email:#8F72E8;
  /* depth: 3 levels, each 2 or 3 soft layers tinted with the ink hue, never pure black */
  --sh-1:0 1px 1px rgba(16,24,40,.04),0 2px 4px -1px rgba(16,24,40,.06);
  --sh-2:0 1px 2px rgba(16,24,40,.05),0 4px 10px -2px rgba(16,24,40,.08),0 12px 24px -8px rgba(16,24,40,.08);
  --sh-3:0 2px 4px rgba(16,24,40,.06),0 12px 28px -6px rgba(16,24,40,.14),0 32px 64px -16px rgba(16,24,40,.18);
  --hl:inset 0 1px 0 rgba(255,255,255,.9);          /* the top edge that catches light */
  --wash:radial-gradient(120% 90% at 100% 0%,rgba(var(--brand-rgb),.07),rgba(var(--brand-rgb),0) 60%);
  --grid:rgba(16,24,40,.09);
}

/* ---------- 1b. tokens: dark ---------- */
:root[data-theme="dark"]{
  color-scheme:dark;
  --bg-sunk:#0A0B0D; --bg:#0E0F12; --surface:#16171B; --surface-2:#1F2026; --surface-raised:#1C1D22;
  --ink:#F3F4F6; --ink-2:#B6BAC4; --muted:#8B909C; --faint:#5F6470;
  --line:rgba(255,255,255,.08); --line-strong:rgba(255,255,255,.14);
  --brand:#5CC0F2; --brand-ink:#8AD3F7; --brand-soft:rgba(92,192,242,.14); --brand-line:rgba(92,192,242,.32); --brand-rgb:92,192,242;
  --btn-a:#FFFFFF; --btn-b:#D5D8DF; --btn-ink:#101218; --btn-edge:rgba(255,255,255,.2);
  --good:#5FD292; --good-bg:rgba(95,210,146,.14); --warn:#EBBF63; --warn-bg:rgba(235,191,99,.14); --bad:#F09182; --bad-bg:rgba(240,145,130,.14);
  /* in the dark, a lighter surface and a lit top edge do the lifting; the drop shadow only grounds it */
  --sh-1:inset 0 1px 0 rgba(255,255,255,.05),0 1px 2px rgba(0,0,0,.4);
  --sh-2:inset 0 1px 0 rgba(255,255,255,.07),0 2px 4px rgba(0,0,0,.4),0 12px 24px -8px rgba(0,0,0,.55);
  --sh-3:inset 0 1px 0 rgba(255,255,255,.08),0 4px 8px rgba(0,0,0,.45),0 24px 56px -12px rgba(0,0,0,.7);
  --hl:inset 0 1px 0 rgba(255,255,255,.06);
  --wash:radial-gradient(120% 90% at 100% 0%,rgba(var(--brand-rgb),.10),rgba(var(--brand-rgb),0) 60%);
  --grid:rgba(255,255,255,.08);
}

/* ---------- 1c. direction A "Cobalt" (not the pick): swap these in to compare ---------- */
:root[data-accent="cobalt"]{
  --brand:#2F62D9; --brand-ink:#2552BF; --brand-soft:#EEF3FD; --brand-line:#C9D7F7; --brand-rgb:47,98,217;
  --btn-a:#3D6FE3; --btn-b:#2A59CB; --btn-ink:#FFFFFF; --btn-edge:#1F47A8;
}
:root[data-accent="cobalt"][data-theme="dark"]{
  --brand:#8FB3FF; --brand-ink:#A9C4FF; --brand-soft:rgba(143,179,255,.14); --brand-line:rgba(143,179,255,.32); --brand-rgb:143,179,255;
  --btn-a:#9DBDFF; --btn-b:#7AA2F5; --btn-ink:#0E1420; --btn-edge:rgba(143,179,255,.4);
}

/* ---------- 1d. tokens: shape, space, type, motion (same in both themes) ---------- */
:root{
  --r-xs:4px; --r-sm:6px; --r-md:8px; --r-lg:12px; --r-xl:16px; --r-pill:999px;
  --sp-1:4px; --sp-2:8px; --sp-3:12px; --sp-4:16px; --sp-5:20px; --sp-6:24px; --sp-8:32px; --sp-10:40px; --sp-12:48px;
  --fs-micro:11px; --fs-meta:12px; --fs-cell:13px; --fs-body:14px; --fs-h3:15px; --fs-title:22px; --fs-kpi:28px; --fs-hero:40px;
  --sans:'Inter',system-ui,-apple-system,'Segoe UI',sans-serif;
  --ctl-h:32px; --row-h:44px; --side-w:248px; --top-h:56px;
  --t-fast:120ms; --t:160ms; --t-slow:240ms; --ease:cubic-bezier(.2,.7,.2,1);
}

/* ---------- 2. base ---------- */
*,*::before,*::after{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font-family:var(--sans);font-size:var(--fs-body);line-height:1.5;
  font-feature-settings:"tnum" 1,"cv11" 1,"ss01" 1;letter-spacing:-.003em;-webkit-font-smoothing:antialiased}
.lk-num{font-variant-numeric:tabular-nums;letter-spacing:-.02em}
:focus-visible{outline:2px solid var(--brand);outline-offset:2px}

/* ---------- 3. card: sits on the page ---------- */
.lk-card{background:var(--surface);border:1px solid var(--line);border-radius:var(--r-lg);box-shadow:var(--sh-1);padding:var(--sp-5) var(--sp-6)}
:root[data-theme="dark"] .lk-card{background:linear-gradient(180deg,rgba(255,255,255,.025),rgba(255,255,255,0) 120px),var(--surface)}
.lk-card-h{display:flex;align-items:center;gap:var(--sp-2);margin-bottom:var(--sp-4)}
.lk-card-h h3{margin:0;font-size:var(--fs-h3);font-weight:600;letter-spacing:-.01em}
.lk-card-h .lk-sp{flex:1}

/* ---------- 4. raised card: floats above the page (the one thing to look at, menus, the AI box) ---------- */
.lk-card.raised{background:var(--surface-raised);border-color:var(--line);box-shadow:var(--sh-2)}
.lk-card.raised.wash{background-image:var(--wash)}
:root[data-theme="dark"] .lk-card.raised{background:linear-gradient(180deg,rgba(255,255,255,.035),rgba(255,255,255,0) 140px),var(--surface-raised)}
:root[data-theme="dark"] .lk-card.raised.wash{background:var(--wash),linear-gradient(180deg,rgba(255,255,255,.035),rgba(255,255,255,0) 140px),var(--surface-raised)}
.lk-pop{background:var(--surface-raised);border:1px solid var(--line);border-radius:var(--r-lg);box-shadow:var(--sh-3)}

/* ---------- 5. tile with a sparkline ---------- */
.lk-tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:var(--sp-4)}
.lk-tile{position:relative;overflow:hidden;display:grid;gap:2px;background:var(--surface);border:1px solid var(--line);border-radius:var(--r-lg);
  box-shadow:var(--sh-1);padding:var(--sp-4) var(--sp-5) 0;min-height:132px;
  transition:box-shadow var(--t) var(--ease),transform var(--t) var(--ease),border-color var(--t) var(--ease)}
:root[data-theme="dark"] .lk-tile{background:linear-gradient(180deg,rgba(255,255,255,.025),rgba(255,255,255,0) 100px),var(--surface)}
a.lk-tile,button.lk-tile{cursor:pointer;text-align:left;font:inherit;color:inherit;text-decoration:none}
a.lk-tile:hover,button.lk-tile:hover{transform:translateY(-1px);box-shadow:var(--sh-2);border-color:var(--line-strong)}
a.lk-tile:active,button.lk-tile:active{transform:none;box-shadow:var(--sh-1)}
.lk-tile .l{display:flex;align-items:center;gap:6px;font-size:var(--fs-meta);font-weight:500;color:var(--muted)}
.lk-tile .l .dot{width:8px;height:8px;border-radius:50%;background:var(--dot,var(--faint))}
.lk-tile .v{display:flex;align-items:baseline;gap:var(--sp-2);font-size:var(--fs-kpi);font-weight:600;line-height:1.2;letter-spacing:-.03em;font-variant-numeric:tabular-nums}
.lk-tile .sub{font-size:var(--fs-meta);color:var(--muted)}
.lk-tile .spk{display:block;width:calc(100% + 2*var(--sp-5));margin:var(--sp-2) calc(-1*var(--sp-5)) 0;height:44px;align-self:end}
.lk-spk-line{fill:none;stroke:var(--brand);stroke-width:1.75;stroke-linecap:round;stroke-linejoin:round;vector-effect:non-scaling-stroke}
.lk-spk-area{fill:url(#lk-fade);stroke:none}
.lk-fade-a{stop-color:var(--brand);stop-opacity:.22}
.lk-fade-b{stop-color:var(--brand);stop-opacity:0}

/* ---------- 6. primary button (ink, with a bevel) and the quiet button ---------- */
.lk-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;height:var(--ctl-h);padding:0 12px;border-radius:var(--r-md);
  font:inherit;font-size:13px;font-weight:550;line-height:1;white-space:nowrap;cursor:pointer;border:0;
  background:var(--surface);color:var(--ink);
  box-shadow:0 0 0 1px var(--line-strong),0 1px 1px rgba(16,24,40,.05),var(--hl);
  transition:background var(--t-fast) var(--ease),box-shadow var(--t-fast) var(--ease),transform var(--t-fast) var(--ease),filter var(--t-fast) var(--ease)}
.lk-btn:hover{background:var(--surface-2)}
.lk-btn:active{transform:translateY(1px);box-shadow:0 0 0 1px var(--line-strong)}
.lk-btn svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round}
.lk-btn.primary{background:linear-gradient(180deg,var(--btn-a),var(--btn-b));color:var(--btn-ink);
  box-shadow:0 0 0 1px var(--btn-edge),inset 0 1px 0 rgba(255,255,255,.18),0 1px 2px rgba(16,24,40,.24),0 2px 6px -1px rgba(16,24,40,.18)}
.lk-btn.primary:hover{filter:brightness(1.12);background:linear-gradient(180deg,var(--btn-a),var(--btn-b))}
.lk-btn.primary:active{filter:none;transform:translateY(1px);box-shadow:0 0 0 1px var(--btn-edge),inset 0 2px 3px rgba(0,0,0,.35)}
:root[data-theme="dark"] .lk-btn.primary{box-shadow:0 0 0 1px var(--btn-edge),inset 0 1px 0 rgba(255,255,255,.6),0 1px 2px rgba(0,0,0,.5)}
:root[data-theme="dark"] .lk-btn.primary:hover{filter:brightness(.94)}
.lk-btn:disabled{opacity:.5;cursor:default;transform:none;filter:none}

/* ---------- 7. pill ---------- */
.lk-pill{display:inline-flex;align-items:center;gap:5px;height:22px;padding:0 8px;border-radius:var(--r-pill);
  font-size:var(--fs-meta);font-weight:550;line-height:1;white-space:nowrap;font-variant-numeric:tabular-nums;
  background:var(--surface-2);color:var(--ink-2);box-shadow:inset 0 0 0 1px var(--line)}
.lk-pill i{width:6px;height:6px;border-radius:50%;background:currentColor;flex:none}
.lk-pill.good{background:var(--good-bg);color:var(--good);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--good) 18%,transparent)}
.lk-pill.warn{background:var(--warn-bg);color:var(--warn);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--warn) 18%,transparent)}
.lk-pill.bad{background:var(--bad-bg);color:var(--bad);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--bad) 18%,transparent)}
.lk-pill.ai{background:var(--brand-soft);color:var(--brand-ink);box-shadow:inset 0 0 0 1px var(--brand-line)}
.lk-pill.live i{box-shadow:0 0 0 3px color-mix(in srgb,currentColor 22%,transparent);animation:lk-pulse 2s var(--ease) infinite}
@keyframes lk-pulse{50%{box-shadow:0 0 0 5px color-mix(in srgb,currentColor 0%,transparent)}}

/* ---------- 8. menu rail and its items ---------- */
.lk-side{width:var(--side-w);background:var(--bg);padding:var(--sp-3);display:flex;flex-direction:column;gap:2px;border-right:1px solid var(--line)}
.lk-side .grp{display:flex;align-items:center;gap:6px;margin:var(--sp-4) 0 var(--sp-1);padding:0 10px;font-size:var(--fs-micro);font-weight:600;letter-spacing:.04em;text-transform:uppercase;color:var(--faint)}
.lk-side .grp .dot{width:7px;height:7px;border-radius:2px;background:var(--dot,var(--faint))}
.lk-nav{display:flex;align-items:center;gap:10px;width:100%;min-height:34px;padding:0 10px;border:0;border-radius:var(--r-md);
  background:transparent;color:var(--ink-2);font:inherit;font-size:13.5px;font-weight:500;text-align:left;text-decoration:none;cursor:pointer;
  transition:background var(--t-fast) var(--ease),color var(--t-fast) var(--ease),box-shadow var(--t-fast) var(--ease)}
.lk-nav svg{width:18px;height:18px;flex:none;fill:none;stroke:currentColor;stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round;color:var(--muted);transition:color var(--t-fast) var(--ease)}
.lk-nav .n{margin-left:auto;font-size:var(--fs-micro);font-weight:600;color:var(--muted);font-variant-numeric:tabular-nums}
.lk-nav:hover{background:color-mix(in srgb,var(--ink) 5%,transparent);color:var(--ink)}
.lk-nav:hover svg{color:var(--ink-2)}
.lk-nav.on{background:var(--surface);color:var(--ink);font-weight:600;box-shadow:0 0 0 1px var(--line),var(--sh-1)}
.lk-nav.on svg{color:var(--brand)}
:root[data-theme="dark"] .lk-nav.on{background:var(--surface-2);box-shadow:0 0 0 1px var(--line),var(--hl)}

/* ---------- 9. top bar ---------- */
.lk-top{position:sticky;top:0;z-index:20;display:flex;align-items:center;gap:var(--sp-3);height:var(--top-h);padding:0 var(--sp-6);
  background:color-mix(in srgb,var(--bg) 82%,transparent);-webkit-backdrop-filter:saturate(1.4) blur(12px);backdrop-filter:saturate(1.4) blur(12px);
  border-bottom:1px solid transparent;transition:border-color var(--t) var(--ease),box-shadow var(--t) var(--ease)}
.lk-top.scrolled{border-bottom-color:var(--line);box-shadow:0 1px 0 rgba(16,24,40,.02),0 4px 12px -6px rgba(16,24,40,.08)}
.lk-top h1{margin:0;font-size:var(--fs-h3);font-weight:600;letter-spacing:-.01em}
.lk-top .crumb{font-size:var(--fs-meta);color:var(--muted)}
.lk-top .lk-sp{flex:1}
.lk-ask{display:inline-flex;align-items:center;gap:8px;height:var(--ctl-h);min-width:220px;padding:0 10px;border-radius:var(--r-md);border:0;cursor:pointer;
  font:inherit;font-size:13px;color:var(--muted);background:var(--surface);box-shadow:0 0 0 1px var(--line-strong),var(--sh-1)}
.lk-ask:hover{color:var(--ink-2);box-shadow:0 0 0 1px var(--brand-line),0 0 0 4px var(--brand-soft)}
.lk-ask svg{width:16px;height:16px;fill:none;stroke:var(--brand);stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round}
.lk-ask kbd{margin-left:auto;font:inherit;font-size:var(--fs-micro);color:var(--faint);padding:1px 5px;border-radius:var(--r-xs);box-shadow:inset 0 0 0 1px var(--line)}

/* ---------- 10. chart container ---------- */
.lk-chart{background:var(--surface);border:1px solid var(--line);border-radius:var(--r-lg);box-shadow:var(--sh-1);padding:var(--sp-5) var(--sp-6) var(--sp-4)}
:root[data-theme="dark"] .lk-chart{background:linear-gradient(180deg,rgba(255,255,255,.025),rgba(255,255,255,0) 120px),var(--surface)}
.lk-chart-h{display:flex;align-items:flex-start;gap:var(--sp-3);margin-bottom:var(--sp-3)}
.lk-chart-h h3{margin:0;font-size:var(--fs-h3);font-weight:600;letter-spacing:-.01em}
.lk-chart-h .big{font-size:var(--fs-kpi);font-weight:600;letter-spacing:-.03em;font-variant-numeric:tabular-nums;line-height:1.2}
.lk-chart-h .lk-sp{flex:1}
.lk-chart svg{display:block;width:100%;height:auto;overflow:visible}
.lk-chart .grid line{stroke:var(--grid);stroke-width:1;stroke-dasharray:2 4;shape-rendering:crispEdges}
.lk-chart .axis text{fill:var(--faint);font-size:11px;font-variant-numeric:tabular-nums}
.lk-chart .line{fill:none;stroke:var(--brand);stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.lk-chart .line.cmp{stroke:var(--faint);stroke-width:1.5;stroke-dasharray:3 4}
.lk-chart .area{fill:url(#lk-fade);stroke:none}
.lk-chart .bar{fill:var(--brand);opacity:.9}
.lk-chart .bar.dim{fill:var(--faint);opacity:.35}
.lk-chart .pt{fill:var(--surface);stroke:var(--brand);stroke-width:2}
.lk-chart-read{margin:var(--sp-3) 0 0;padding-top:var(--sp-3);border-top:1px solid var(--line);font-size:var(--fs-cell);color:var(--ink-2)}
.lk-chart-read b{color:var(--ink);font-weight:600;font-variant-numeric:tabular-nums}
.lk-tip{position:absolute;pointer-events:none;background:var(--surface-raised);border:1px solid var(--line);border-radius:var(--r-md);box-shadow:var(--sh-3);padding:8px 10px;font-size:var(--fs-meta);font-variant-numeric:tabular-nums}

/* ---------- 11. table ---------- */
.lk-tbl{width:100%;border-collapse:separate;border-spacing:0;font-size:var(--fs-cell)}
.lk-tbl th{position:sticky;top:var(--top-h);z-index:1;height:36px;padding:0 var(--sp-3);text-align:left;font-size:var(--fs-meta);font-weight:500;color:var(--muted);
  background:var(--surface);border-bottom:1px solid var(--line-strong);white-space:nowrap}
.lk-tbl td{height:var(--row-h);padding:0 var(--sp-3);border-bottom:1px solid var(--line);vertical-align:middle;transition:background var(--t-fast) var(--ease)}
.lk-tbl tr:last-child td{border-bottom:0}
.lk-tbl .num{text-align:right;font-variant-numeric:tabular-nums;letter-spacing:-.01em}
.lk-tbl tbody tr:hover td{background:color-mix(in srgb,var(--brand) 5%,transparent)}
.lk-tbl tbody tr.on td{background:var(--brand-soft)}
.lk-tbl tbody tr.on td:first-child{box-shadow:inset 2px 0 0 var(--brand)}
.lk-tbl .thumb{width:32px;height:32px;border-radius:var(--r-sm);object-fit:cover;background:var(--bg-sunk);box-shadow:0 0 0 1px var(--line);vertical-align:middle;margin-right:10px}
.lk-tbl .mbar{display:inline-block;width:56px;height:4px;border-radius:2px;background:var(--bg-sunk);vertical-align:middle;margin-left:8px;overflow:hidden}
.lk-tbl .mbar i{display:block;height:100%;border-radius:2px;background:var(--brand)}

/* ---------- 12. motion ---------- */
.lk-in{animation:lk-in var(--t-slow) var(--ease) backwards}
.lk-in:nth-child(2){animation-delay:40ms}.lk-in:nth-child(3){animation-delay:80ms}.lk-in:nth-child(4){animation-delay:120ms}
@keyframes lk-in{from{opacity:0;transform:translateY(6px)}}
/* .lk-draw needs pathLength="1" on the path. Do not put it on a sparkline: non-scaling-stroke breaks the dash maths. */
.lk-draw{stroke-dasharray:1;stroke-dashoffset:1;animation:lk-draw 700ms var(--ease) 120ms forwards}
@keyframes lk-draw{to{stroke-dashoffset:0}}
.lk-skel{border-radius:var(--r-sm);color:transparent!important;background:linear-gradient(90deg,color-mix(in srgb,var(--ink) 7%,var(--surface)) 25%,color-mix(in srgb,var(--ink) 3%,var(--surface)) 50%,color-mix(in srgb,var(--ink) 7%,var(--surface)) 75%) 0 0/200% 100%;animation:lk-shim 1.4s linear infinite}
@keyframes lk-shim{to{background-position:-200% 0}}
@media (prefers-reduced-motion:reduce){.lk-in,.lk-draw,.lk-skel,.lk-pill.live i{animation:none}.lk-draw{stroke-dashoffset:0}.lk-tile,.lk-btn{transition:none}}
```

### The markup each part expects

Sparkline tile (the gradient is defined once per page):

```html
<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
  <linearGradient id="lk-fade" x1="0" y1="0" x2="0" y2="1"><stop class="lk-fade-a" offset="0"/><stop class="lk-fade-b" offset="1"/></linearGradient>
</defs></svg>

<a class="lk-tile" href="#">
  <span class="l">Sales</span>
  <span class="v">$48,210 <span class="lk-pill good">+12.4%</span></span>
  <span class="sub">vs last 7 days</span>
  <svg class="spk" viewBox="0 0 200 44" preserveAspectRatio="none">
    <path class="lk-spk-area" d="M0 34 L25 30 ... L200 6 V44 H0Z"/>
    <path class="lk-spk-line" d="M0 34 L25 30 ... L200 6"/>
  </svg>
</a>
```

Menu item with icon, the three states:

```html
<div class="grp"><span class="dot" style="--dot:var(--c-meta)"></span>Meta</div>
<a class="lk-nav" href="#"><svg viewBox="0 0 24 24">...</svg>Live now<span class="n">42</span></a>   <!-- default; hover is CSS -->
<a class="lk-nav on" href="#"><svg viewBox="0 0 24 24">...</svg>Load ads</a>                          <!-- active -->
```

Top bar with the AI button (add class `scrolled` from a scroll listener once the page has moved):

```html
<header class="lk-top">
  <div><div class="crumb">Brand name</div><h1>Home</h1></div>
  <span class="lk-sp"></span>
  <button class="lk-ask"><svg viewBox="0 0 24 24">...</svg>Ask Locus AI<kbd>Ctrl K</kbd></button>
  <button class="lk-btn primary">New report</button>
</header>
```

Chart container, with the one sentence under it:

```html
<section class="lk-chart">
  <div class="lk-chart-h"><div><h3>Sales by day</h3><div class="big">$48,210</div></div><span class="lk-sp"></span><button class="lk-btn">Last 7 days</button></div>
  <svg viewBox="0 0 640 220">
    <g class="grid"><line .../></g> <g class="axis"><text ...>$8k</text></g>
    <path class="area" d="..."/> <path class="line cmp" d="..."/> <path class="line lk-draw" pathLength="1" d="..."/>
    <circle class="pt" cx="630" cy="30" r="4"/>
  </svg>
  <p class="lk-chart-read">Sales are <b>12.4%</b> up on the week before.</p>
</section>
```

Table row: see `saas-look-demo.html`. `tr.on` is the selected row, `td.num` is a number cell, `.mbar` is the small in-cell bar.

### Which live class each part replaces

| Spec class | Live class today | Where |
|---|---|---|
| `.lk-card` | `.v2card`, `.card` | `profit/lx.css:719`, `:721` |
| `.lk-card.raised` | none (new level) | |
| `.lk-pop` | things using `--sh-pop` | `profit/v2.css:586`, `:898` |
| `.lk-tile` | `.v2tile` | `profit/lx.css:719`, `:722-728` |
| `.lk-pill` | `.lx-st`, `.v2d` | `profit/lx.css:758`, `:730` |
| `.lk-nav` | `nav.tabs .v2nav button[data-t]` | `profit/v2.css:563-564` |
| `.lk-chart` | `.v2chart` inside a `.v2card` | `profit/lx.css:748-749` |
| `.lk-tbl` | `.v2tbl` | `profit/lx.css:753-755` |
| `.lk-skel` | the `--sk-a` / `--sk-b` skeletons | `profit/v2.css:929-930` |
| `.lk-btn`, `.lk-top`, `.lk-ask` | Not checked. I did not trace the live button and top bar classes. |

## 7. What to avoid

| Avoid | Why | Do this |
|---|---|---|
| Purple or indigo gradients, gradient text | The stock "AI app" look; it dates fast and says template | One solid accent. The only gradients are the 2-stop button fill and the chart fade |
| Glass (blur) on cards and menus | Hurts reading over busy content and costs frames on phones | Blur in one place only: the sticky top bar |
| Neon glows on lines, bars or numbers | Reads as a gaming dashboard, and hides the data's real edge | No glow. Remove `--v5-glow` (`profit/lx.css:709`, `:714`) |
| One hard shadow (`0 2px 8px rgba(0,0,0,.2)`) or pure black shadows | Looks dated and dirty on a cool page | The three layered, ink-tinted levels |
| More than three depth levels | Everything floating means nothing is | Card, raised, floating |
| A different colour per tile, or red and green bars | Colour stops meaning anything | One data hue; judgement in a pill or a word (`profit/lx.css:697-698`) |
| A thick coloured stripe down the side of a card | A cheap way to fake hierarchy | The wash, or a pill |
| Pure black page, pure white text in the dark theme | Harsh, and shadows and highlights have nowhere to go | `#0E0F12` page, `#F3F4F6` text |
| Using the platform colours for buttons or washes | Blurs "which platform is this" | Platform colour is a dot or a logo tile only |
| Bounce or spring animation, anything that loops | Tiring by the tenth visit | Under 250ms, ease out, once |
| All caps for more than a tiny group label | Slow to read | Sentence case; caps only on the 11px menu group label |
| Emoji as icons | Looks different on every device | Lucide, already in the app (`profit/icons.js:1-8`) |
| Paragraphs on a page | Cole: "I'm realistically not going to read all of this" | Tile, chart, one sentence. Method notes go behind the "..." menu, which the kit already has (`profit/lx.css:9-10`) |

## 8. How this answers Cole's notes

| Cole said | In this spec |
|---|---|
| "It can look really flat whenever colors are just really plain" | Three surface levels, layered shadows, lit top edge, accent wash (section 3). See the screenshots |
| "A lot more visual" | Every number tile carries a sparkline; every chart ends in one sentence, the WelLTV way (`round2/welltv-public.md:206-209`) |
| "Is Live now referring to Meta?" | Menu groups per platform with a coloured marker (`.lk-side .grp .dot`), and platform pills in tables |
| "AI suggestions or whatever we name our AI" | A `.lk-pill.ai` label on anything the AI wrote, and the raised, washed card for the suggestion itself. The demo says "Locus AI" as a placeholder; the name is Cole's call |
| "An AI question button like WelLTV's" | `.lk-ask` in the top bar on every page, with a keyboard hint. WelLTV puts search in the top bar with a Cmd+K hint (`welltv.md:56`) |
| "Meta status" not "System status" | Not a look question. Out of scope here |

## 9. Rolling it out

Sizes are rough guesses, not estimates from a ticket.

1. **Tokens (small).** Put the values from sections 1 to 1d of the CSS into the light and dark blocks at `profit/v2.css:523-538` and point `--v5-sh`, `--v5-sh-hi`, `--sh-lift`, `--sh-pop` at `--sh-1`, `--sh-2`, `--sh-2`, `--sh-3`. Most of the app picks the look up from that alone, because the v5 block already reads those tokens (`profit/lx.css:719-722`).
2. **Buttons, menu, top bar (medium).** These three need real rule changes. The live classes for buttons and the top bar were not traced in this pass.
3. **Charts (medium).** Drop the glow, add the fade gradient and the one-sentence line. The sentence needs copy per chart.
4. **Redo the mocks with this CSS (small each).** The 14 mock files can link `saas-look.css` directly.
5. **Check on a phone and in Safari** before calling it done. Not done here.

## 10. Open questions for Cole

1. Accent A or B? Look at `saas-look-light.png` against `saas-look-cobalt.png`.
2. Light or dark as the default? The app opens dark today (`profit/index.html:6368`); the mocks he reviewed were light.
3. The AI's name on the pill and the Ask button.
