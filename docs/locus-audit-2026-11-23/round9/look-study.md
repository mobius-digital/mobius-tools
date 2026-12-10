# Round 9: the look study. Rich and professional at the same time

Written 2026-11-24 after Cole's note on the round 7 "pro" mocks:

> "What happened to all of the SaaS colors that we had, the colors and the gradients? Right now it looks like we just turned to boring on everything. It doesn't look inviting. I don't look at it and get excited to look at the numbers. We're missing the gradient. We're missing the colors that draw our eyes to certain places. And we got a little too boxy, instead of that nice flowy SaaS professional look."

And on the name: "This is called Locus. The sign in page, the loading screen (right now it is a Mobius Digital logo), redesigning the logo, any animations that are clean. I'm going to buy a domain and call it Locus."

## 0. The short answer

1. **Was it on purpose? Yes, and it went too far.** Round 7 answered "dinky, like Canva" by removing every gradient, fill, shadow and tint. That fixed the chunky marks but threw out the colour with them. Round 7's own rule 1 says "No gradients on any data mark" and rule 16 says "no shadow". That is the boring.
2. **The two complaints are about different things, so both can be fixed at once.** "Canva" was about the *marks*: fat rounded bars, 40 pills, rings, numbers inside bars. "Boring" is about the *surfaces and light*: no colour, no depth, no flow. Keep the thin precise marks from round 7 and put the colour, gradient and depth back on the surfaces, the lead chart series, the one number that matters and the primary action.
3. **Four directions are specified below** (A light sky to indigo, B navy rail with blue, violet and teal, C warm paper with coral to amber, D full dark with glowing data). They need to be shown, not described: one Home screen, one sign-in page and one loading screen in each, side by side.
4. **Six logo marks for Locus are specified** with coordinates, plus a wordmark. My pick to draw first is mark 2 (the L with the point) and mark 6 (three lines meeting in one point).

## 1. What was looked at, and what was not

Opened and looked at (the images themselves):

- `round3/saas-look-light.png` (the "Ink and Sky" demo Cole approved first), and read `round3/saas-look.md` in full.
- Today's pro pass: `prev/WarRoom.png`, `prev/Main.png`, `prev/Meta.png`, `prev/CopyAnalysis.png`, `prev/MeetingTeam.png`.
- `round7/pro-look.md` in full, and the token block at the top of `mocks/project/look.css` (lines 9 to 71) plus where the round 7 section starts (line 349).

Not looked at:

- `mocks/v1/*.dc.html` exists (8 files) but I did not render or open them. `saas-look.md` describes them as white boxes with no shadow at all, so they are not "the colourful one".
- The round 4 to 6 mocks (the ones with gradient bars, the navy, blue and purple blocks, the tinted AI strip, the cut, hold, raise ladder). I only know them from round 7's description of what it removed. Those are very likely the "SaaS colours and gradients" Cole remembers, more than the round 3 demo, which had only one soft blue.
- `saas-look-dark.png`, the cobalt screenshots and `saas-look-demo.html` were not opened this pass.

Web research today:

| Source | Read how | What it gave |
|---|---|---|
| Linear, "How we redesigned the Linear UI" (linear.app/now/how-we-redesigned-the-linear-ui) | Fetched, summarised by a small model | Themes built in LCH from three inputs (base, accent, contrast); elevation worked out with black and white opacities; text contrast raised |
| Linear, "Behind the latest design refresh" (linear.app/now/behind-the-latest-design-refresh) | Fetched, summarised | Sidebar a few notches dimmer so content stands out; fewer dividing lines, softened and rounded; greys moved warmer |
| Stripe, "Designing accessible color systems" (stripe.com/blog/accessible-color-systems) | Fetched, summarised | Colours built in a perceptual space (Lab) so every hue stays vivid and still passes 4.5 to 1 for small text |
| Vercel Geist colours (vercel.com/geist/colors) | Fetched, summarised | 10 step scales: 100 to 300 backgrounds, 400 to 600 borders, 700 to 800 solid fills, 900 to 1000 text. Grey is the default for everything; shadows stay see-through |
| Stripe home page gradient | Search summary of third-party teardowns only | A moving mesh of purple, blue and cyan in one band behind the header; third-party hexes #635BFF, #80E9FF, #0A2540 (not from Stripe) |
| Mercury | Search summary of third-party breakdowns only | White cards, pale lavender navigation, a thin blue line chart with a gradient fill, pale periwinkle washes kept off interactive parts. The sources disagree on the typeface |
| Triple Whale | Search summary; the blog itself returned 403 again | 2024 redesign: new palette, light and dark, less clutter. No colour values found |
| Sign-in pages (Clerk, Supabase) | Search returned general advice only | Nothing specific. See "from memory" below |

**From memory, not checked today:** how Ramp, Arc, Raycast, Attio, Northbeam, Amplitude, June, Clerk and Supabase look. Where the report leans on one of them it says "from memory". I did not open any of these products or take screenshots of them.

**Computed, not judged by eye:** every contrast number below was computed with a script (WCAG formula) on the hex values. None of the four palettes has been rendered. A palette on paper and a palette on screen are different things, so treat every hex as a starting value to be tuned once it is on a real screen.

## 2. What was lost in the pro pass, and what to keep

### 2.1 Lost (comparing the round 3 screenshot to today's five)

| Element | Round 3 "Ink and Sky" (seen) | Today's pro pass (seen) | Effect |
|---|---|---|---|
| **Gradient area fill under chart lines** | Sales by day has a sky fill fading to nothing; all four KPI tiles have a filled sparkline to the card edge | Home and Meta charts are bare 1.5px lines on white. Sparklines are thin black scribbles | The chart stops being the thing your eye goes to. Home's main chart reads like a stock ticker |
| **Raised cards** | Tiles and cards sit on a grey page with a soft two-layer shadow, 12px corners | Flat panels, 8px corners, 1px hairline, no shadow. KPI tiles merged into one strip with dividers | Nothing is in front of anything. This is the "boxy" feeling: every region is a ruled rectangle |
| **Tinted card and accent wash** | The Suggestions card has a corner glow of the accent and a raised shadow | Suggestions is a plain table with a black button. The AI line is a bare sentence with a small "LOCUS AI" label | The one thing on the page that asks for a decision looks like every other row |
| **Accent glow and focus colour** | Ask Locus AI has a sky icon and a glow ring on hover; the active menu item has a sky icon | Still there in the top bar, but it is the only blue on the page besides the chart line | No colour path through the page |
| **Bevelled buttons** | Ink buttons with a lit top edge and soft drop shadow | Kept (Review all, Approve, Save decision) | Kept, but black is now the only "strong" colour on the page, so the page reads black and white |
| **Colour per platform** | Coloured squares in the menu and coloured dots in the table pills | Kept as 10px squares | Kept, but they are now the most colourful thing on the screen, which is backwards |
| **Coloured status pills** | Green Scale, amber Watch, red Cut, green +12.4% | Replaced by a 6px dot and a word, and a tiny triangle delta | Right call for 40 pills on a screen, wrong for the 3 or 4 that matter |
| **In-cell data bars in the accent colour** | ROAS bar in sky | Bars are ink black or grey; only click rate is sky | Tables read as monochrome |
| **Selected row wash** | The selected table row is tinted sky with a sky left edge | Not seen in today's screens | No "you are here" inside a table |
| **Gradient bars, colour blocks, tinted AI strip** (round 4 to 6) | Not seen by me. Round 7 lists them as removed | Gone | These were over-done, but they were the colour Cole remembers |

Counted on today's screens (by eye): Home has one sky line, two green or red deltas and four platform squares. Everything else is black, grey and white. War Room has more colour only because of the ladder zones.

### 2.2 Worth keeping from the pro pass

These are what make it read as analytical and they do not fight colour at all:

- **Aligned numerals.** Tabular figures, right-aligned number columns, the same decimals down a column, three number sizes only.
- **Thin gauges.** The bullet bar with a goal tick, the War Room ladder on a real scale with the brand's own numbers under it, the pace tick replacing the ring.
- **Real tables.** One list, one panel, hairline rows, 11px uppercase heads, the sort order said in the header. "Ads that switch on by themselves" as a table instead of 12 mini cards.
- **Few pills.** Status as a dot and a word in dense lists. Never a sentence in a pill.
- **One brand per full-width row** in the War Room, same columns in the same place.
- **Direct labels on charts** (the last value printed at the line's end) and event markers ("Early sale ended Nov 17").
- **The plain-words call** ("Raise 25%. $3,200 to $4,000 a day") with Approve only where a yes is needed.

### 2.3 The rule that reconciles them

Round 7 rule 1 said "colour means a state or a data series, never decoration". Keep the first half. Replace "never decoration" with: **colour and gradient also mean importance and place.** One number, one series, one action and one region per screen get the brand gradient. The marks themselves (bars, ticks, table cells) stay thin and exact.

## 3. Principles for "rich but professional"

### 3.1 Where colour and gradient go, and how strong

| Place | Treatment | Strength |
|---|---|---|
| **Behind the page header** (the top 220 to 280px of the content area) | A soft mesh: two or three blurred blobs of the brand gradient, fading to the page colour. It scrolls away with the header | 8 to 14% in light, 18 to 28% in dark. Never behind a table |
| **The one number that matters on the page** (MER on Home, new-customer MER in the War Room) | Larger (40px), and either gradient text or a gradient underline 3px thick | Full strength. One per page. Gradient text only at 28px and up, never on body text |
| **The lead chart series** | 2px line in the brand colour, area fill from 24 to 30% down to 0, a soft glow under the line, a ringed end point | Glow: 6px blur at 30 to 35% in light, 8px at 50% in dark. Lead series only. Every other series is grey or a thin second hue with no fill |
| **The primary action** | Gradient fill with the lit top edge (bevel) and a coloured shadow under it | Full. One primary button per view. Secondary buttons stay white or ghost |
| **Active state** (menu item, tab, selected row) | Tinted wash plus a gradient mark: a 3px gradient bar on the menu item, a 2px gradient underline on the tab, a 6% wash on the row | 6 to 10% wash |
| **Hero tiles** (the 3 or 4 KPI tiles at the top of a page) | White raised tile with a faint corner wash and a filled sparkline in the brand colour. The first tile may be a full gradient tile with white text | Wash 6 to 8%. At most one full gradient tile per page |
| **The decision card** (Suggestions, "needs your yes") | Raised card with a gradient hairline border (1px, the brand gradient at 60%) and a corner wash | The only card with a coloured edge |
| **Section moods** | Each top-level area may carry a different tint of the header mesh: business pages the brand tint, each ad platform a whisper of its own colour, Black Friday its own | 6 to 10%, in the header mesh only |
| **Brand surfaces** (sign-in, loading, empty states, the client's first screen) | The gradient at full strength, large | This is where it is allowed to be loud |

### 3.2 Where colour and gradient never go

- **Not on dense data marks.** Table cell bars, gauge fills, goal ticks, ladder zones stay flat. A gradient on a 4px bar is what looked like Canva.
- **Not as a second meaning for status.** Good, warn and bad are solid colours and never the brand gradient. A gradient must never be read as "good".
- **Not on body text, table text or labels.**
- **Not on more than one number per page.**
- **Not as the platform colour.** Platforms stay flat dots or logo tiles. The brand is always a gradient and platforms are always flat, so they cannot be confused even when the hues are close.
- **Not rainbow.** Two stops for small things (buttons, underlines), three stops only for large surfaces (header mesh, sign-in, logo).
- **No glow on numbers, bars or text.** Glow is for one chart line and one focus ring.
- **No glass blur on cards.** Blur stays in the sticky top bar only (round 3 rule, still right).

### 3.3 How to be less boxy

1. **Fewer borders.** A card is separated from the page by a shadow and a surface step, not by a 1px box. Where a border stays it is see-through at 6 to 8%.
2. **Tinted section backgrounds instead of ruled panels.** Group related things on a faint tinted band (page colour mixed with 3 to 4% of the brand) with 20 to 24px corners and no border. The cards sit on the band.
3. **Soft shadows tinted with the brand hue**, not grey. Two or three layers, negative spread (round 3 section 3.2). The tint is what makes white cards on a pale page feel warm or cool on purpose.
4. **Larger radius, one scale.** Cards 16, hero cards and tinted bands 20 to 24, buttons and inputs 10, pills full. Data marks keep 2px. Big soft outside, sharp inside.
5. **A flowing shape behind the page header.** The mesh in 3.1. It breaks the grid at the top of every page, where there is no data to disturb.
6. **Gradient hairlines.** Where a divider is needed between big regions, use a 1px line that fades out at both ends (transparent, line colour, transparent) instead of a ruled edge to edge line.
7. **Let the chart bleed.** The main chart's fill runs to the card's left and right edges under the padding line, and the card has no inner header rule.
8. **Rows inside a table still get hairlines.** That is data, not boxiness. The fix is around tables, not inside them.
9. **Dim the rail a step** so content stands out (Linear did exactly this in its refresh), or make the rail the colour (direction B).
10. **Tiles are separate objects again**, with 16px gaps. The joined KPI strip with dividers is the single most boxy thing in today's screens.

### 3.4 Hierarchy by colour

Four levels, in order of how much colour each gets:

1. **The answer** (one number, one chart line): brand gradient, largest size.
2. **The ask** (primary button, the decision card): brand gradient fill or edge.
3. **State** (good, warn, bad): solid colour, small, with a word. A pill is allowed again for the 3 or 4 states that matter on a screen; dot and word everywhere else.
4. **Everything else**: ink and three neutrals.

Test for any screen: blur your eyes. You should see one large coloured thing, one button, and a few small coloured dots. If you see more, remove colour. If you see none, that is today's pro pass.

### 3.5 Charts

- Lead series: 2px, round joins, brand colour (or a horizontal gradient along the line from stop 1 to stop 2), area fill 24 to 30% to 0, glow as in 3.1, last point ringed with the value printed beside it.
- Comparison series: 1.5px dashed neutral, no fill. Second real series (ad spend against sales): 1.5px solid in the accent hue, no fill.
- Bars: one hue, a vertical gradient from 100% to 70% of the same hue is allowed on chart bars 12px and wider. 4px rounded tops. Never on table cell bars.
- Grid: horizontal only, 1px, 6 to 8% tint, dashed 2 4 is fine again. No plot box.
- Axis text 11px in the faint neutral, tabular.
- Hover: a vertical hairline and a raised tooltip with the level 3 shadow.
- One sentence under the chart with the numbers bold (kept from round 3).
- Motion: the line draws once in 700ms, the fill fades in after it, the headline number counts up once. Nothing loops.

### 3.6 What the good ones do (and how sure I am)

- **Stripe**: vivid colour in one band (the moving mesh on the home page), the product itself calm and exact. Colours built so every hue is vivid and readable (their own post, read today). The mesh being purple, blue and cyan is from third-party teardowns.
- **Linear**: almost no colour in the chrome, a dimmed sidebar, soft separators, colour only in status and one accent (their own posts, read today). The glow effects people copy are on its marketing site, not the app (from memory and a third-party critique).
- **Vercel**: grey for everything, colour scales with fixed jobs per step (their own page, read today).
- **Mercury**: white cards, pale lavender navigation, thin blue line with a gradient fill, pale washes kept off interactive parts (third-party breakdowns only).
- **Ramp, Attio, Arc, Raycast, Northbeam, Amplitude, June**: from memory. Ramp: warm off-white with one acid yellow-green. Attio: white, soft shadows, coloured object icons. Arc: the user picks a gradient and the whole frame takes it. Raycast: dark with one red glow and lit edges. Not checked today.
- **Clerk and Supabase sign-in**: from memory. One centred card, logo above, social buttons first, email second, a quiet patterned or gradient backdrop, almost nothing else. Not checked today.

The common pattern, which I am confident of: **loud colour lives in one or two large calm areas and on one or two small sharp things, and the data in between is neutral and exact.** None of them colour everything, and none of them colour nothing.

## 4. Four directions

Shared by all four (kept from round 3 and round 7): tabular figures, three number sizes (40 hero, 28 KPI, 13 table), right-aligned number columns, thin gauges, tables with hairline rows, Lucide icons at 1.5 stroke, motion under 250ms with one easing, status as solid good, warn, bad.

Fonts: all are on Google Fonts. I believe each has tabular figures, but I did not test them today. Check `font-variant-numeric: tabular-nums` on the real font before building; if a font fails, keep it for headings and use Inter for numbers.

### A. "Ink and Sky, turned up"

**Mood:** the look Cole approved, with the lights on. Bright, airy, cool. Sky running into indigo.

| Token | Hex | Note |
|---|---|---|
| Page | `#F4F6FB` | cool, a touch bluer than round 3 |
| Surface (card) | `#FFFFFF` | |
| Tinted band | `#EAF0FA` | section backgrounds, wells |
| Text (ink) | `#0E1424` | 18.4 on white |
| Neutral 1 (body) | `#3A4358` | 9.9 |
| Neutral 2 (muted) | `#68738A` | 4.8 on card, 4.4 on page: use on cards, darken a step for small text on the page |
| Neutral 3 (faint) | `#9AA4B8` | 2.5: axis ticks and group labels only |
| Line | `rgba(20,40,90,.08)` | |
| Gradient stops | `#38BDF8` to `#2F7BF6` to `#4F46E5` | sky, blue, indigo. 135 degrees |
| Button gradient | `#2A6CF0` to `#4F46E5` | white text 4.7 to 6.3 |
| Accent (solid, lines and focus) | `#2F7BF6` | 4.0 on white: lines and icons |
| Accent text | `#1D5FD1` | 5.8 |
| Good | `#12855A` | 4.6 |
| Warn | `#9A5B00` | 5.4 |
| Bad | `#C4321F` | 5.5 |
| Meta | `#2D6BFF` | |
| Google | `#E8A100` | |
| TikTok | `#12B5A6` | |
| Amazon | `#F0652F` | |
| Email and SMS | `#9B6BF2` | |

- **Type:** Inter for everything, Inter Tight (600) for page titles and the hero number. No change for the team's eyes.
- **Radius:** cards 16, hero card and tinted bands 20, buttons and inputs 10, pills full.
- **Shadow:** blue-tinted. Card: `0 1px 2px rgba(30,60,140,.05), 0 6px 16px -4px rgba(30,60,140,.10)`. Raised: add `0 18px 40px -12px rgba(47,123,246,.18)`. Primary button: `0 6px 16px -4px rgba(63,90,230,.45)` plus the lit top edge.
- **Cards:** white, no visible border, shadow does the work. The decision card gets a 1px gradient edge and a sky corner wash at 8%.
- **Tiles:** four separate raised tiles. Each has a filled sky sparkline to the edge. The first tile (the page's main number) is a full sky to indigo gradient tile with white text and a white sparkline.
- **Buttons:** primary is the blue to indigo gradient with a bevel and a blue shadow. Secondary white with a hairline ring. The ink button from round 3 stays for "Approve" in dense rows where a gradient would be too much.
- **Rail:** same pale page colour, dimmed one step (`#EEF2F9`). Active item: white raised chip, a 3px sky to indigo bar on its left, icon in the gradient.
- **Top bar:** see-through with blur. Ask Locus AI is a white field with a gradient ring on focus and a small gradient spark icon.
- **Header:** a soft mesh of sky and indigo at 10% in the top right behind the page title, fading out by 260px.
- **Charts:** line runs sky to indigo left to right, fill 26% sky to 0, glow 6px at 30%, comparison dashed grey.
- **Logo:** the mark filled with the sky to indigo gradient on white; the wordmark in ink.
- **Sign-in:** split page. Left 45%: white, the logo, "Sign in to Locus", Google button, email field, gradient button. Right 55%: a large sky to indigo mesh with a real product chart card floating on it at a slight overlap, soft shadow. Feels like Stripe's lightness.
- **Risk:** the blue and Meta's blue are neighbours, and the indigo end is near the Email violet. Told apart by form (brand is a gradient, platforms are flat dots or logo tiles). Safest of the four; also the least new.

### B. "Deep Field"

**Mood:** confident and grown-up. A deep navy rail frames a bright workspace; blue, violet and teal light it. Reads as a finance-grade product.

| Token | Hex | Note |
|---|---|---|
| Rail | `#0B1437` to `#101B4A` | vertical gradient, with a faint violet glow at the bottom left |
| Rail text / rail muted | `#C9D2F2` / `#8A95C2` | 12.0 / 6.1 on the rail |
| Page | `#F5F7FC` | |
| Surface | `#FFFFFF` | |
| Tinted band | `#ECEFFA` | |
| Text (ink) | `#0B1230` | navy ink, 18.4 |
| Neutral 1 | `#39426A` | 9.7 |
| Neutral 2 | `#646D90` | 4.7 on page |
| Neutral 3 | `#A3ABC6` | 2.3: decoration only |
| Line | `rgba(11,18,48,.08)` | |
| Gradient stops | `#22D3C5` to `#3B82F6` to `#7C3AED` | teal, blue, violet. Three stops on large surfaces only |
| Button gradient | `#2F6BFF` to `#6D4AFF` | white text 4.5 to 5.2 |
| Accent (second data hue) | `#0FB5AE` teal | 2.5 on white: marks only, never text |
| Accent text | `#2F5BE0` | not computed |
| Good | `#0B8457` | 4.7 |
| Warn | `#9A5B00` | 5.4 |
| Bad | `#CF2F3C` | 5.1 |
| Meta | `#4C8DFF` | |
| Google | `#F5B301` | |
| TikTok | `#FF4D7D` | pink-red, because teal is taken by the accent |
| Amazon | `#FF8A1F` | |
| Email and SMS | `#C084FC` | |

- **Type:** Geist for everything, Geist Mono for small technical labels (dates in logs, IDs). Sharper and more "instrument" than Inter.
- **Radius:** cards 14, the content area itself has a 24px top-left corner where it meets the rail (the page looks like a sheet laid on the navy), buttons 10.
- **Shadow:** navy-tinted. Card: `0 1px 2px rgba(11,18,48,.06), 0 8px 20px -6px rgba(11,18,48,.12)`. Raised: add `0 24px 48px -16px rgba(60,70,200,.22)`.
- **Cards:** white, borderless, navy shadow. The decision card has a violet corner wash and a blue to violet hairline.
- **Tiles:** four raised white tiles; each sparkline in a different step of the gradient (teal, blue, violet) only if they are different measures. The hero tile is navy (`#0B1437`) with a teal to violet glow in one corner and white numerals. A dark tile on a light page is this direction's signature.
- **Buttons:** blue to violet gradient with bevel and a violet shadow. Secondary white.
- **Rail:** the brand. Group labels in rail muted, items in rail text, the active item a see-through white chip at 10% with a teal to violet bar on its left and white text. Platform dots glow slightly on the dark. The Locus logo sits at the top in white with the gradient point.
- **Top bar:** white, see-through with blur, sitting on the light sheet. Ask Locus AI field with a violet ring on focus.
- **Header:** a mesh of blue and violet at 8% behind the title, with one teal blob.
- **Charts:** lead series blue with a blue to violet line gradient, fill 24% to 0, glow 6px at 35%. Second series teal, no fill. Bars blue fading to 70%.
- **Logo:** white wordmark on the navy rail; the point of the mark in the teal to violet gradient. On light: navy mark, gradient point.
- **Sign-in:** full navy page with a slow, large teal, blue and violet aurora in the upper half. One white card in the centre, 20px corners, deep shadow. Logo above the card in white. Feels like a product you would trust with money.
- **Risk:** the dark rail changes every screen, so it is the biggest visual change for the team. A dark rail beside client creative thumbnails needs to be seen. Violet is the "AI app" colour that round 3 warned about; here it is one stop of three, not the theme. Email violet is close to the brand violet.

### C. "Warm Paper"

**Mood:** inviting and human. Warm paper, soft white cards, one hot coral to amber gradient. Friendly on the surface, precise in the numbers. The one that least looks like every other SaaS.

| Token | Hex | Note |
|---|---|---|
| Page | `#FBF7F1` | warm paper |
| Surface | `#FFFFFF` | |
| Tinted band | `#F3ECE2` | |
| Text (ink) | `#1F1A17` | warm near-black, 16.1 on page |
| Neutral 1 | `#4A413B` | 10.0 |
| Neutral 2 | `#73685F` | 5.1 on page |
| Neutral 3 | `#A89D93` | 2.7: decoration only |
| Line | `rgba(60,40,20,.09)` | |
| Gradient stops | `#FF5A4E` to `#FF8A3D` to `#FFB02E` | coral, orange, amber |
| Button gradient | `#FF8A3D` to `#FFB02E` with **ink text** | ink on it is 7.3 to 9.4. White text on these fails (3.1 to 3.3), so the button text is dark |
| Brand text and links | `#C2410C` | 5.2 |
| Accent (cool counterweight, second data hue) | `#0F766E` deep teal | 5.5 |
| Good | `#177A4F` | 5.3 |
| Warn | `#8A6100` | 5.5. Dark mustard, always with a word |
| Bad | `#B4233C` | 6.5. Crimson, deliberately away from the coral |
| Meta | `#2F6FED` | |
| Google | `#C79A00` | olive gold, darker than the brand amber |
| TikTok | `#0FA3A3` | |
| Amazon | `#8B5E34` | box brown, because orange is the brand here |
| Email and SMS | `#8B5CF6` | |

- **Type:** DM Sans for the interface and numbers; Instrument Serif (italic) for the one accent word in a page title, which the live app already does (`profit/accent.js`). The serif word is what makes it feel warm instead of just orange.
- **Radius:** the roundest. Cards 18, tinted bands 24, buttons 12, pills full. Data marks still 2px.
- **Shadow:** warm brown tint. Card: `0 1px 2px rgba(80,50,20,.05), 0 8px 20px -6px rgba(80,50,20,.10)`. Raised: add `0 20px 44px -14px rgba(255,120,60,.20)`.
- **Cards:** white on paper, borderless. The decision card has a coral corner wash at 7% and a coral to amber hairline.
- **Tiles:** four white raised tiles with coral sparklines filled to the edge. The hero tile is the full coral to amber gradient with ink numerals.
- **Buttons:** orange to amber gradient, ink text, bevel, warm shadow. Secondary white. Ink button for dense rows.
- **Rail:** paper, slightly deeper (`#F6EFE5`). Active item: white raised chip with a coral to amber bar.
- **Top bar:** paper, see-through with blur.
- **Header:** a sunrise: a coral and amber mesh at 12% rising from the top left behind the title.
- **Charts:** lead series coral (3.1 on white, so 2.5px wide, not 2) with a coral to amber fill 28% to 0, glow 6px at 30%. Comparison dashed warm grey. The second series is the deep teal. Warm lead against a cool comparison reads very clearly.
- **Logo:** the mark in coral to amber; the wordmark in warm ink.
- **Sign-in:** paper page. Left: logo, a serif line ("Good morning." or "Where your numbers meet."), Google button, email, gradient button. Right: a large soft sunrise mesh with one white KPI card floating on it. Feels like a product a brand owner is happy to open.
- **Risk:** the most collisions of the four. The brand lives next to warn (amber), bad (red) and Amazon (orange). The palette above moves each of them away, but it has to be seen on the War Room, where red and amber carry real meaning. Orange also sits beside golf-green and jewellery-gold client creative. Highest reward for "inviting", highest risk for "analytical".

### D. "Night Signal"

**Mood:** a control room at night. Near-black blue, cards lit from the top edge, the data glowing cyan. The one that makes numbers exciting. Best on the TV mode and the War Room.

| Token | Hex | Note |
|---|---|---|
| Page | `#070A13` | blue-black, not pure black |
| Surface | `#0F1422` | |
| Surface 2 (hover, inner) | `#161C2E` | |
| Raised | `#1B2238` | |
| Text | `#EEF2FF` | 16.4 on surface |
| Neutral 1 | `#B4BCD6` | 9.7 |
| Neutral 2 | `#7F89A8` | 5.3 |
| Neutral 3 | `#525B78` | 2.7: decoration only |
| Line | `rgba(255,255,255,.07)` | |
| Gradient stops | `#5EEAD4` to `#38BDF8` to `#818CF8` | mint, cyan-blue, periwinkle |
| Button gradient | `#4FD8FF` to `#818CF8` with **dark text** `#06101F` | 11.4 to 6.4 |
| Accent (lead data) | `#4FD8FF` | 11.0 |
| Second accent (compare, highlight) | `#F472B6` pink | 6.9. Used rarely |
| Good | `#4ADE80` | 10.5 |
| Warn | `#FBBF24` | 11.0 |
| Bad | `#FB7185` | 6.8 |
| Meta | `#6AA1FF` | |
| Google | `#FFC53D` | |
| TikTok | `#FF5C8A` | |
| Amazon | `#FF9F43` | |
| Email and SMS | `#B794F6` | |

- **Type:** IBM Plex Sans for the interface, IBM Plex Mono for small numeric labels, axis ticks and timestamps. The mono detail is what sells "instrument".
- **Radius:** cards 14, buttons 10, pills full.
- **Shadow:** shadows barely show in the dark, so lift is a lighter surface plus a lit top edge: `inset 0 1px 0 rgba(255,255,255,.06), 0 1px 2px rgba(0,0,0,.5)`. Raised: `inset 0 1px 0 rgba(255,255,255,.08), 0 16px 40px -12px rgba(0,0,0,.7)`. Glow (one per page): `0 0 0 1px rgba(79,216,255,.35), 0 0 32px -6px rgba(79,216,255,.35)`.
- **Cards:** `#0F1422` with a faint white gradient over the top 120px and a 1px see-through edge. The decision card has the cyan glow ring.
- **Tiles:** dark tiles; the number in white, the sparkline cyan with glow and a fill fading to nothing. The hero number is gradient text (mint to periwinkle) at 40px.
- **Buttons:** cyan to periwinkle gradient, dark text, soft cyan glow under it. Secondary: surface 2 with a lit edge.
- **Rail:** the page colour, no divider line; separation by a 1px gradient hairline that fades top and bottom. Active item: surface 2 chip, lit edge, cyan icon, a small cyan glow dot.
- **Top bar:** see-through with blur over the page.
- **Header:** an aurora: mint and periwinkle blobs at 22% behind the title, fading by 300px.
- **Charts:** this is the point of D. Lead line 2px cyan with an 8px glow at 50%, fill 30% to 0, ringed end point with its own glow. Comparison dashed `#525B78`. Grid at 6% white. Bars cyan fading to 60%.
- **Logo:** white wordmark; the point of the mark glows cyan.
- **Sign-in:** blue-black page, a slow aurora behind a dark glass card with a lit edge, the logo drawing itself on above it. Feels like Linear and Raycast (from memory).
- **Risk:** dark is harder on long tables in a bright office, and client creative (bright product photos) can glare against it. The app opens dark today (`profit/index.html:6368` per round 3), so the team is used to it, but every mock Cole has reviewed has been light. Glow is one step from "gaming dashboard" if it spreads past the one line. Best answer may be D as the dark theme of A or B rather than the only look.

### How the four differ at a glance

| | A Ink and Sky, turned up | B Deep Field | C Warm Paper | D Night Signal |
|---|---|---|---|---|
| Ground | cool light | navy rail, light sheet | warm paper | blue-black |
| Gradient | sky to indigo | teal, blue, violet | coral to amber | mint, cyan, periwinkle |
| Button text | white | white | ink | dark |
| Font | Inter, Inter Tight | Geist, Geist Mono | DM Sans, Instrument Serif | IBM Plex Sans, Plex Mono |
| Card radius | 16 | 14 | 18 | 14 |
| Signature | gradient hero tile | navy hero tile and navy rail | serif accent word, sunrise header | glowing chart line |
| Change for the team | smallest | large (rail) | large (temperature) | large (theme) |
| Biggest risk | too safe | violet cliche, dark rail | status and Amazon collisions | glare, glow overuse |

A and D pair naturally (light and dark of one cool family). B and D also pair. C stands alone and would need its own dark theme designed.

My read, as taste and not a finding: **A is what Cole asked for by name, B is the one most likely to make him say "that's a real SaaS", C is the one most likely to feel inviting to a brand owner.** I would show all four on one real screen before anyone picks.

## 5. The logo

A locus is a place; in maths it is the set of all points that satisfy one rule (a circle is the locus of points the same distance from a centre). For this product it means: the one place where every platform's numbers meet. So every idea below has **one point** in it.

All marks are drawn on a 48 by 48 box, strokes with round caps and joins, and must still read at 16px (the browser tab). The point is always the gradient; the rest is ink (or white on dark).

### Mark 1. Point and orbit

- A filled circle, radius 5, at (24,24): the point.
- An ellipse centred (24,24), rx 19, ry 9, rotated minus 30 degrees, stroke 3, no fill, with a gap of about 40 degrees where it passes behind the point's upper right.
- A small filled circle, radius 2.5, on the ellipse at its lower left end.
- Reads as: everything circles one place. Risk: looks like an atom or a planet; many science and crypto logos use it.

### Mark 2. The L and the point (pick to draw first)

- One stroke, width 6: `M14 8 V26 A10 10 0 0 0 24 36 H40`. A lowercase-feeling L whose corner is a quarter circle of radius 10.
- A filled circle, radius 4.5, at (31,19): it sits exactly on the diagonal of the corner, inside the L's arms, like a point plotted on two axes.
- The stroke is ink; the point is the gradient.
- Reads as: an L, a chart's two axes, and the one point that matters on it. It is a letter, a graph and the name's meaning at once, and it survives at 16px because it is two shapes.
- Animation: the L draws from the top (500ms), then the point drops in with a small scale from 0.6 to 1 (180ms).

### Mark 3. The pin of two curves

- Two mirrored leaf shapes that overlap. Left: `M24 42 C8 28 10 8 24 8 C30 8 34 12 34 18` stroke 4. Right: the mirror about x=24.
- Simpler filled version: two closed teardrops, each `M24 42 C10 30 10 8 24 8 C26 8 26 42 24 42 Z` and its mirror, at 70% opacity each so the overlap in the middle is darker.
- A filled circle, radius 4, at (24,20).
- Reads as: a map pin, "this place". Risk: the most common "location" symbol there is; looks like a maps app.

### Mark 4. The dot grid that converges

- A 5 by 5 grid of dots, centres at x and y = 8, 16, 24, 32, 40.
- Each dot's radius depends on its distance d from the focus at (32,16): radius = 3.4 minus 0.09 times d, never below 0.8. The focus dot is 3.4; the far corner is about 0.8.
- Opacity falls the same way, from 100% to 30%. The focus dot is the gradient; the rest are ink.
- Reads as: a field of data with one spot in focus. Very "analytics". Risk: 25 dots turn to mud at 16px, so it needs a 3 by 3 version for the tab icon.

### Mark 5. The ring of points (the maths definition)

- Twelve dots, radius 2, on a circle of radius 17 around (24,24), one every 30 degrees.
- A centre dot, radius 3, in ink.
- The dot at 30 degrees (the "1 o'clock" position) is radius 4 and is the gradient.
- Reads as: a locus drawn literally, a set of points the same distance from a centre, with one picked out. Also reads as a dial or a clock. Risk: loading-spinner look. That can be used on purpose: this mark is its own loading animation (the dots light up in turn, then settle).

### Mark 6. Three lines meeting (second pick)

- Three strokes, width 4, coming in from the left and converging on one point:
  - `M6 10 C22 10 26 24 38 24`
  - `M6 24 H38`
  - `M6 38 C22 38 26 24 38 24`
- A filled circle, radius 5, at (38,24), drawn over the line ends.
- The lines are ink at 100%, 70% and 100% (or three steps of the gradient); the point is the gradient.
- Reads as: Meta, Google and email flowing into one place. It tells the product's story better than any other mark and it echoes the funnel and path charts already in the app. Risk: reads as a "merge" icon (developers know it from Git) and has no letter in it.

### The wordmark

- Lowercase **locus**, in the direction's heading font, weight 600, tracking minus 0.03em. Lowercase keeps the five letters even: l, o, c, u, s are all round or straight with no descenders, so it sits as a clean bar.
- The **o** carries the idea: its counter (the hole) is filled with a gradient dot about 45% of the o's inner width, so the o is a ring with a point in it. That is mark 1 and mark 5 in miniature, and it means the wordmark alone works without a separate symbol.
- Alternative: leave the o plain and set mark 2 to the left of the word at cap height, with a gap equal to the l's width.
- Colour: ink on light, white on dark; only the point is the gradient. Never the whole word in gradient.
- The tab icon is the mark alone on a rounded square (radius 22% of the side) in the direction's darkest tone, the point in gradient.

Not checked: whether any of these marks or the name "Locus" clash with an existing trademark or product in this market. That and the domain search need to happen before anything is drawn for real. I did not look up domains.

## 6. Sign-in and loading, for every direction

### Sign-in

- **One page for team and clients**, same layout. A client arriving from an invite sees their brand's logo tile beside the Locus logo ("Dartee Golf on Locus") and their email filled in. The team sees Locus alone.
- **Order on the card:** logo, one line ("Sign in to Locus"), the Google button first (if that is how the team signs in today; not checked), then email, then the primary gradient button. One quiet line under it for "Trouble signing in?". Nothing else.
- **The backdrop is where the gradient is loud**: the mesh or aurora at full strength, slow drift (one loop per 20 seconds or more, off when "reduce motion" is on).
- **A real piece of product on the page** in A and C (a KPI card or chart floating on the mesh), so the first thing anyone sees is what they came for.
- No Mobius Digital logo on it. If it must be said, "by Mobius Digital" as 12px muted text in the footer.

### Loading screen (replaces the Mobius logo)

1. Page colour of the direction, nothing else.
2. The mark draws on: stroke first (500ms, ease out), then the point arrives (180ms scale and fade). In D the point's glow breathes once.
3. Under it, a 2px hairline 120px wide fills with the gradient to show progress (real progress if the app knows it, otherwise a steady fill that never goes backwards).
4. The moment data is ready, the mark fades (160ms) and the page's skeleton is already in the shape of the page. No spinner anywhere.
5. Total: under a second on a normal load. If the load is under 300ms, skip the splash and show skeletons only, so it never flashes.

Inside the app, the same point is the "working" signal: a 6px gradient dot that pulses beside "Ask Locus AI" while it thinks, and in the tab icon while a long job runs.

## 7. What I would show Cole next

1. **One screen, four ways.** Home (`Main`) in A, B, C and D with the same numbers, as four full screenshots on one page. Home has every part: tiles, the main chart, a decision card, a table.
2. **The War Room in his top one or two**, because that is where thin gauges and colour have to live together, and where C's collisions show.
3. **Sign-in and loading** in the same top one or two, with mark 2 and mark 6.
4. Then one pick, and the tokens go into `look.css` as a new section; the round 7 classes keep their shapes and take the new surfaces.

Not done in this study: no mock was rebuilt, no CSS was changed, nothing was rendered.

## 8. Not verified

- None of the four palettes has been seen on a screen. Contrast was computed; harmony was not judged by eye.
- Accent text in B (`#2F5BE0`) was not computed. The page-on-muted fix in A ("darken a step") has no hex yet.
- The four fonts' tabular figures were not tested.
- Ramp, Attio, Arc, Raycast, Northbeam, Amplitude, June, Clerk and Supabase were not opened today. Mercury, Stripe's gradient and Triple Whale are from third-party or search summaries.
- The Linear, Stripe and Vercel pages were read through a summarising fetch, not line by line by me.
- I did not see the round 4 to 6 mocks or the v1 mocks, so "what Cole liked before" is partly inferred from round 7's notes.
- Trademark and domain for "Locus" were not checked.
- How the team and clients sign in today (Google, magic link, password) was not checked.

Sources: [Linear redesign](https://linear.app/now/how-we-redesigned-the-linear-ui), [Linear design refresh](https://linear.app/now/behind-the-latest-design-refresh), [Stripe accessible colour systems](https://stripe.com/blog/accessible-color-systems), [Vercel Geist colours](https://vercel.com/geist/colors), [Stripe teardown, third party](https://uirip.pages.dev/blog/teardowns/stripe), [Mercury breakdown, third party](https://www.925studios.co/blog/mercury-design-breakdown), [Triple Whale new interface](https://kb.triplewhale.com/en/articles/8638732-new-user-interface), [Linear website critique](https://anthonyhobday.com/blog/20230119.html).
