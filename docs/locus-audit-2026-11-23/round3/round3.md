# Locus round 3: the decision (2026-11-24)

Workspaces wins (two of three judges, 8/10 each). The buyer judge preferred the platform rail for click count; that gap is closed with a jump row between platforms, the platform and tab in every link, the agency view opening on the person's own platform, and suggestion counts on Home and agency Today. Nothing is built. No screen was opened in a browser, so tab counts on a phone are untested.

## Answers to what Cole raised

**Some brands have no Triple Whale. Can we report on them from Shopify alone?**

Not today, yes after one build. Triple Whale is both the pixel and Locus's only door into the store, and the Mobius Shopify app is installed on 0 of 12 brands, so VetriPaws, Dental Fresh and SpeedIn show nothing about the store. First a small fix (stop showing '0 sales' where there is no source), then sync Shopify orders so sales, MER, LTV and last-click sales per ad work without Triple Whale; only first-click and cross-device paths still need it.

Proof: round3/tw-dependency.md:13-16, :90-91, :161-183; profit/worker/src/hub.js:177 ('Store money is Shopify through Triple Whale'). Shopify last click per ad is from Shopify's docs, not tested on a store.

**Is 'Live now' Meta, or everything?**

In the first mocks it was Meta only and never said so. Now Live now is a tab inside each platform (Ads > Meta > Live now), and Ads > All platforms > Live now shows every platform in its own block plus an 'Also live' strip for emails and the site offer. The platform is in the page title and in the link.

Proof: round3/platform-coverage.md:23, :52-56; round2/round2.json:12

**Load ads: for Meta or Google?**

Meta only, because loading is built for Meta only. It is a team-only tab at Ads > Meta > Load ads and does not appear on Google, TikTok or Amazon until loading exists there.

Proof: round3/platform-coverage.md:82-84

**Top ads: what are you looking at?**

Each platform has its own Top ads tab: Meta by ad or by angle on Triple Whale sales, Google by campaign type or by ad from Google's top 20. All platforms > Top ads shows one row per platform, never one mixed ranking, because Meta and Google ads are counted two different ways today. Amazon says Products, not Top ads.

Proof: round3/platform-coverage.md:59-61

**Do we get a section per platform, and a view of the whole business working together?**

Yes to both. Ads holds All platforms, then Meta, Google, TikTok and Amazon, each a workspace with the same tabs in the same order, its status chip and its owner's weekly plan. Business holds the pages that are never one platform: This month, Full funnel, Customers, Sales, Website.

Proof: round3/proposal-workspaces.md:5-9; account-health/worker/src/checkin.js:42-46 (Radhesh Google, Hamza Amazon)

**Touch points like Triple Whale: this ad, then this ad, then purchase?**

Yes, buildable now for Triple Whale brands: Business > Full funnel > Path to purchase shows the top channel paths as chips with order counts, and you open a path to see the ads inside it. Proven on Dartee: 430 orders in 30 days, 36% had two or more touches, top mixed path Meta > Google at 13 orders. Locus stores only part of this today, so it needs a nightly pull, not new access.

Proof: round3/journeys.md:10, :34-62, :136

**What people buy next, how quickly, what category?**

Yes: Business > Customers > What they buy next, as ranked rows by category or product, with days between orders on the Repeat orders tab. Proven on Dartee: belt then belt is 663 customers at a median 41 days, belt then ball marker is 64 at 34 days. Limit: product names are blank on about 90% of Dartee orders before July 2025, cause not checked.

Proof: round3/journeys.md:100-122

**Amazon, and the 'Data Drive' subscription?**

The tool is Data Dive (datadive.tools), $39 a month Starter plan: keyword rank tracking with no API and one Amazon account, so it cannot feed Locus and cannot hold Lucky as a second account. The first Amazon page does not need it: Bonk's Amazon sales and ad spend are already in Triple Whale ($18,413 sales, $1,684 ad spend, last 30 days) and Locus does not read the ads yet. That Hamza is the one using Data Dive is a guess; ask him.

Proof: round3/amazon-datadive.md:7-12, :22-27, :91-99; https://datadive.tools/pricing

**What does 'Protected ads' mean?**

It is the setting that turns a sale's Meta ads off when the sale ends and keeps them off. The name was backwards, so it becomes 'Turn off ads when a sale ends', in Brand settings > Goals beside the ad rules. An ad Locus AI will not cut gets a 'Leave on' chip with the reason.

Proof: round3/small-facts.md:73-97; account-health/worker/src/drops.js:1-12

**'System status': shouldn't it be 'Meta status'?**

The page is not Meta only: it checks Meta, Google Ads, Shopify, Pinterest, OpenAI and Claude, so it goes back to its real name, Platform status. Your 'Meta status' becomes a chip on the Meta page ('Meta status: working'), with the same on Google. TikTok and Amazon can only show a link today.

Proof: round3/small-facts.md:19-42, :65; account-health/worker/src/pulse.js:15-29

**An AI question button like Well/AI, and what is our AI called?**

Yes: 'Ask Locus AI' sits in the top bar of every page and opens knowing the page and platform, and each chart gets a 'Read this for me' button. The chat already exists as Ask Locus and can already reach journeys and next purchases; it has about nine names and no home. 'Locus AI' is a placeholder until you name it.

Proof: round3/small-facts.md:117-121, :144-157, :177; quality last tested 2026-10-09, not today

**Suggestions should say they are from our AI**

The page title is 'Suggestions from Locus AI' and the menu word carries a small AI mark. Each row has a chip, 'Locus AI' or 'Your ad rules', because rows start from your fixed rules and the AI then keeps, changes or adds to them.

Proof: round3/small-facts.md:187-196; account-health/worker/src/buyerlist.js:6-8; buyerai.js:14-20

**'LTV', not 'Lifetime value'**

LTV everywhere. It was in two mock places, the round 2 word list and three lines of live help text; all are on the change list.

Proof: round3/small-facts.md:204-234

**Email & SMS should look like what Max is doing**

Email & SMS becomes one menu item with Max's four tabs: Snapshot, Campaigns, Flows, List Growth. His 31 pages fold to these 4 plus 4 Customers tabs, because we run email for 7 brands, not 118. Each tab opens on four tiles and one lead chart.

Proof: round3/email-like-max.md:13-21, :116-125. Only 6 of Max's 31 pages were seen in screenshots; the rest were judged by name.

**Too much text**

Agreed, and the cause is words per chart: the Customers mock had about 332 words of sentences and one chart. New rule: 60 words of sentences per screen, none inside tiles or chart cards, one takeaway strip of 16 words, and the paragraph appears only when you press 'Read this for me'. The budgets are a judgment set from WelLTV's best screens, not a measured standard.

Proof: round3/welltv-visual.md:170-181, :223-245, :303

**The look is flat**

All 14 mock files had zero shadows. The new look uses three surface levels, soft layered shadows, a lit top edge, one accent as a faint wash, and chart fills that fade out. WelLTV is flat too, so this goes past it; the demo page and four screenshots are in round3/ (rendered in Edge only).

Proof: round3/saas-look.md:16-18, :48; round3/welltv-visual.md:10; round3/saas-look-demo.html

## Brand menu

Rail items, top bar and foot not counted (my count): Meta-only brand 18, 19 in sale season. Brand on all four platforms 22, 23 in season. Round 2 had about 25.

### Home

One page. Shows a suggestion count per platform for the team and a 'What Mobius changed' link that opens Ads > All platforms > Changes made.

| Page | Covers | Tabs | Lead chart | Client sees | Built today |
|---|---|---|---|---|---|
| Home | Whole business: store sales, every ad platform, email, in one screen | none | Whole funnel as one strip, over four sparkline tiles | yes | partly |

### Business

Whole business, never one platform. Was 'Results'; renamed because each platform now has its own results. This month is first because it is the owner's first click.

| Page | Covers | Tabs | Lead chart | Client sees | Built today |
|---|---|---|---|---|---|
| This month | Whole business: store sales and all ad spend against the plan | Pace, Plan, Profit, Costs | Sales so far against the month's plan, one line with the plan as a dashed line | yes | yes |
| Full funnel | Whole business: every ad platform, website, checkout, orders, repeat orders, email | Whole funnel, Website steps, Path to purchase | One horizontal funnel: ad click, site visit, cart, checkout, order, second order, with the drop between steps | yes | no |
| Customers | Whole business: every store customer, from order history (Triple Whale today, Shopify later). Amazon buyers are counted apart. | Snapshot, LTV, Repeat orders, What they buy next | LTV curve at day 30, 60, 90, 180, 365 against the CAC line | yes | partly |
| Sales | Whole store: sales by day, by product, and stock | By day, Products, Inventory | Sales by day, stacked new against returning customers | yes | yes |
| Website | The website only, from GA4 and Search Console. The step by step funnel moved to Full funnel > Website steps. | Pages, SEO | Landing pages ranked by visits with a thin conversion bar | yes | yes |
| Money leaks | Fixes found across ads, Google search terms, website and email. The Google rows also show in Ads > Google > Suggestions for the team. | Ads, Search terms, Website, Email | Ranked rows, dollars a week at stake as a bar | yes | yes |

### Ads

A platform shows only if Locus is connected to it or it spent in the last 90 days. With one platform, All platforms is hidden. Every platform page has the same tabs in the same order, a status chip, the owner's weekly plan, and a chip row that jumps to the same tab on another platform. The platform and tab are in the title and the link ('Live now · Meta').

| Page | Covers | Tabs | Lead chart | Client sees | Built today |
|---|---|---|---|---|---|
| All platforms | Every ad platform the brand runs, side by side. Not email, not the website, except the 'Also live' strip on Live now. | Side by side, Live now, Top ads, Changes made | Spend by day as stacked columns, one fixed colour per platform, over a table with one row per platform (spend, sales, pace, live count) | yes | partly |
| Meta | Meta only (Facebook and Instagram ads). Sales are Triple Whale's count. | Overview, Live now, Top ads, Suggestions (team), Load ads (team), Changes made | Meta spend and sales by day with the goal line; Meta checks block under it for the team | yes | partly |
| Google | Google Ads only (Search, Shopping, Performance Max). No Load ads: loading is not built for Google. | Overview, Live now, Top ads, Suggestions (team), Search terms (team), Changes made | Google spend by day stacked by campaign type | yes | partly |
| TikTok | TikTok ads only, totals from Triple Whale. One page, no tabs, tagged 'totals only' with the line 'Connect TikTok for more'. | none | TikTok spend and sales by day | yes | partly |
| Amazon | Amazon only: Amazon sales, and Amazon ads on Amazon's own count (labelled). Not website sales. | Overview, Products, Campaigns | Amazon sales by day split 'from ads' and 'not from ads', with the website as a second line | yes | no |

### Email & SMS

One menu item, Max's four tab names. A brand with no Klaviyo sees Snapshot only, marked 'not connected', never 0%.

| Page | Covers | Tabs | Lead chart | Client sees | Built today |
|---|---|---|---|---|---|
| Email & SMS | Email and SMS only (Klaviyo). Sales number is Triple Whale's; flows against campaigns comes from Klaviyo. | Snapshot, Campaigns, Flows, List Growth | Email & SMS sales by day, stacked flows against campaigns, with share of store as a line | yes | partly |

### Creative

Unchanged from round 2.

| Page | Covers | Tabs | Lead chart | Client sees | Built today |
|---|---|---|---|---|---|
| Production | Ads being made, for every platform | Board, List, Live |  | yes | yes |
| Creators | Creator videos and people, for every platform | To review, Videos, People, Discord (team), Brief |  | yes | yes |
| Library | The brand's photos, footage and finished ads | Photos, Footage, Finished ads, Reference ads |  | yes | yes |

### Calendar

Unchanged from round 2.

| Page | Covers | Tabs | Lead chart | Client sees | Built today |
|---|---|---|---|---|---|
| All dates | Everything dated: ads, emails, offers, launches | none | Timeline strip | yes | yes |
| Week ahead | The next 7 days across ads, email and the site | none |  | yes | yes |
| Offers | Sales and offers on the site | none |  | yes | yes |
| [The sale's name] (in season) | The whole business during that sale | Pace, Plan |  | yes | yes |

### Reports

Unchanged from round 2.

| Page | Covers | Tabs | Lead chart | Client sees | Built today |
|---|---|---|---|---|---|
| Reports | Whole business reports | Weekly, Monthly, Daily |  | yes | yes |
| Documents | Plans and files shared with the client | none |  | yes | yes |

### Requests

| Page | Covers | Tabs | Lead chart | Client sees | Built today |
|---|---|---|---|---|---|
| Requests | Asks between the client and Mobius, any topic | Waiting on Mobius, Waiting on you, Done |  | yes | yes |

### Top bar and foot

Not counted as pages.

| Page | Covers | Tabs | Lead chart | Client sees | Built today |
|---|---|---|---|---|---|
| Ask Locus AI | Everything Locus can read; opens knowing the page and platform you are on ('Ask about Google') | Ask, Recent, Saved charts |  | no | partly |
| Tasks | Team to-dos for this brand | none |  | no | yes |
| Brand settings | The brand's setup. Goals holds the ad rules and 'Turn off ads when a sale ends'. Integrations lists all four ad platforms with a switch to show one early. | About, Brand profile, Goals, Integrations, Data check, Contacts, Notifications, Logins |  | no | yes |

## Agency menu

**All brands**

- Today (suggestion counts per platform and per brand)
- This month: Pace, Profit, Customers, Sales, Email & SMS
- Benchmarks: Right now, Last 30 days

**Ads (the rail opens on the person's own platform; each platform shows a brand count; clicking a brand lands on the same tab inside that brand)**

- All platforms: Side by side (a row per brand, a column per platform), Live now, Top ads, Changes made
- Meta: Suggestions, Overview (with Meta checks, a row per brand), Live now, Load ads, Changes made
- Google: Suggestions, Overview, Live now, Search terms, Changes made
- TikTok: one page, totals only
- Amazon: Overview, Products, Campaigns

**Creative**

- Production: Needs someone, All cards
- Creators: By brand, To review

**Calendar**

- All dates
- [The sale's name] (in season): Pace, Plan

**Reports**

- To send: Due, Sent, Skipped
- Shared links

**Clients**

- Client list
- Requests
- Meetings
- New clients

**Mobius**

- Billing
- Margin
- Team
- Platform status: Outages, Integrations
- Playbook

**Top bar and foot**

- Tasks
- Ask Locus AI
- Agency settings

## What a client does not see

- Suggestions on every platform (kept for the Lucky HQ login and a client who runs their own ads, gameplan.md:207)
- Load ads
- Google > Search terms tab (the client sees the same fixes in Business > Money leaks)
- The Meta checks block on Meta > Overview
- The Tests view inside Top ads
- Changes made by anyone other than Mobius
- Meta's own sales count (team only, labelled, round3/tw-dependency.md:199)
- Any 'connect to unlock' tile and any 'not built yet' tab
- Creators > Discord tab
- Brand settings and Tasks
- Ask Locus AI chat, until Cole decides; 'Read this for me' on charts stays
- A platform the brand does not use: never shown empty
- For a client, platform pages start folded and All platforms opens first (Meta for a one-platform brand)

## Page rules (visual first)

- Chart first: tiles, then one takeaway strip, then the lead chart. No paragraph above the first chart.
- Per screen height: 60 words of sentences at most. Whole page: 150 at most.
- Page subtitle: 12 words, one line, the question the page answers.
- Tile: 0 sentences. Label, big number, change pill, sparkline, source chip. One caption of 5 words at most, only if the number is unclear.
- Chart card: a title of 8 words or fewer that is the question. 0 sentences by default. No 'how to read' line; if it needs one, change the chart.
- Table card: 0 sentences, headers of 3 words at most, thin bars under numbers.
- Suggestion card: 14 words. The action as the title, numbers as chips, the ad set as a goal bar and one pill, the reason behind the 'Why' button.
- Definitions: none on the page. Behind an (i) on the label.
- The verdict banner becomes one takeaway strip per page: one sentence, 16 words or fewer, numbers bold, marked with the AI's icon and name.
- List pages (Live now) get no strip: status chips with counts that filter the list.
- 'What this shows' under a chart becomes, in this order: a marker on the chart ('Half by day 38'), a one or two word shape chip, then a 'Read this for me' button that writes 2 or 3 sentences only when pressed, with 'Ask a follow-up' and 'Send to client Slack'.
- Resolved conflict: saas-look.md asks for one sentence under every chart, welltv-visual.md asks for none. None wins, because Cole said he will not read it. The .lk-chart-read style is used only for the 'Read this for me' answer.
- One fixed colour per platform everywhere (Meta, Google, TikTok, Amazon, Email), as a dot or logo tile only, never a button or wash.
- Chart per question: trend = line or area with soft fill; platform split = stacked columns; repeat timing = day bars with a dark peak bar and a 'half by day N' marker; what they buy next = ranked rows with bars, not a flow diagram; whole funnel = one horizontal funnel; touch points = platform chips in order, top 5 paths; dates = a timeline strip.
- Every tile carries a source chip. A number with no source says 'not connected' or 'no sales source', never 0.
- A tab that is not built is marked 'not built yet' in the mock (Meta learning and 50-ad count, placements at ad set level, Google brand vs non-brand, Shopping).
- The word budgets are a judgment from WelLTV's best screens (round3/welltv-visual.md:303), not a measured standard.

## The look

**Accent:** Direction B, 'Ink and Sky': near-black bevelled buttons (#2B2E37 to #16181D) and one blue for data, focus and selection (#1583C7, text #0B5E94, wash #E9F4FB; dark #5CC0F2). Chosen over cobalt because cobalt #2F62D9 sits too close to the Meta blue #5B8DEF when platforms must read apart. This is taste; cobalt stays in the CSS as data-accent='cobalt' and both are in the screenshots.

Depth from five things together: three surface levels (page #F3F4F7, card #FFFFFF, at most one raised card per page); three shadow levels, each two or three soft ink-tinted layers; a see-through hairline plus a lit top edge; one accent used as a faint corner wash on the raised card, selected rows and the AI box; charts with an area fill fading from 22% to 0, dashed horizontal grid and a dashed grey comparison line. Inter stays, with tabular numbers. The menu rail shares the page grey with Lucide icons and a coloured square per platform. Mocks are light with a dark toggle (the live app opens dark today, profit/index.html:6368). Rendered in Edge only; Safari, Firefox and phones not tested.

**Avoid**

- Purple or indigo gradients and gradient text
- Blur anywhere except the sticky top bar
- Neon glows on lines, bars or numbers (drop --v5-glow, profit/lx.css:709 and :714)
- One hard shadow or pure black shadows
- More than three depth levels
- A different colour per tile, or red and green bars
- A thick coloured stripe down the side of a card
- Pure black page or pure white text in the dark theme
- Platform colours on buttons or washes
- Bounce or spring animation, anything that loops except the skeleton and the Live dot
- All caps beyond the 11px menu group label
- Emoji as icons
- --faint for body text or table headers (contrast 2.6 light, 3.0 dark); use --muted
- Paragraphs on a page

Full tokens and component CSS (same text as saas-look.css):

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

## Word changes

| From | To | Why |
|---|---|---|
| Lifetime value | LTV | Cole's word. Mocks Customers.dc.html:100 and Words.dc.html:91, round2/round2.json:56, live help text profit/index.html:5209-5210 and profit/callscreen.js:1163. |
| Results (menu group) | Business | Each platform now has its own results; one word for the whole company. Not tested on a reader. |
| By platform | All platforms > Side by side | The platforms are now their own pages; this is the one place they sit together. |
| Live now, Top ads, Suggestions, Load ads, Changes made (menu items) | Tabs inside Meta, Google and All platforms, titled 'Live now · Meta' | The path and title always say which platform. |
| Top ads (Amazon) | Products | Amazon is judged per product; ad sales there are Amazon's own count. |
| By angle, Tests (Google Top ads) | By campaign type, By ad | Angle and Tests are Meta creative ideas; Google has campaign types and its top 20 ads. |
| Website > Funnel | Full funnel > Website steps | One funnel, not two. 'Drop-off' is the fallback word if this tests badly. |
| Customer Journey (Max's word) | What they buy next | Cole uses 'journey' for ad touch points. |
| Customer journey (ad touch points) | Path to purchase | Says what the chart is; keeps it apart from next purchases. |
| Customers: Overview, Lifetime value, Repeat orders | Customers: Snapshot, LTV, Repeat orders, What they buy next | Four plain tabs; Max's six jargon tabs fold in. |
| Email & SMS: Campaigns, Flows, Subscribers | Email & SMS: Snapshot, Campaigns, Flows, List Growth | Max's page names, as Cole asked. |
| Protected ads | Turn off ads when a sale ends | It keeps ads off; it does not protect them. Helper line: 'Locus AI will never suggest turning these back on.' |
| (an ad the AI will not cut) | 'Leave on' chip with the reason | The second thing 'Protected' was read as. |
| System status | Platform status (agency page) and a 'Meta status' chip on the Meta page | The page watches six platforms, not Meta alone. |
| Suggestions | Suggestions, with an AI mark; page title 'Suggestions from Locus AI'; row chip 'Locus AI' or 'Your ad rules' | Cole asked that it say it is from our AI; rows are part rules, part AI. |
| Why this suggestion | Why Locus AI suggests this | Same. |
| Ask Locus, the Strategist, Morning read, Locus read, AI read, Claude, AI drafts | Locus AI (placeholder name); button 'Ask Locus AI' | One AI had about nine names; 'Strategist' is also a job title on screen. |
| What this shows (paragraph under charts) | 'Read this for me' button | Words only when asked. |
| 0 sales (brand with no Triple Whale) | 'no sales source', with Meta's count labelled 'Meta's count' for the team | 0 was a missing source, not a count. |
| (platform seen only through Triple Whale) | 'totals only' tag; 'Locus AI does not suggest here yet' | Honest about thin data; never a zero. |
| Too early, and the Meta rule settings (on Google Suggestions) | Removed there; the Google goal is shown | Google has no wait rules yet; only leak finder rows. |

## Build work this adds

| What | Size | Needs |
|---|---|---|
| Stop the false zero: for a brand with no Triple Whale show Meta spend on Home, and 'Meta's count' not '0 sales' in Suggestions | S | No new connection. profit/worker/src/worker.js:457-458 and the buyer list. Do this before any menu work: VetriPaws' top suggestion today says pause on a false zero. |
| Get stores connected to Shopify: own store address field per brand, add read_all_orders, read_inventory, read_discounts, read_returns once | S to M | Shopify's answer on the Nov 15 review (not checked), or a custom app per store that needs no review. |
| Sync Shopify orders into the four tables Locus already reads, with a source column, plus the source chip and fallback order on every tile | M to L | Stores connected. Existing pages then work for no-Triple-Whale brands without page changes. |
| Total spend from platform reads (store Google spend by day) | S to M | Read exists at account-health/worker/src/google.js:224. |
| Sales per ad from Shopify last click, run beside Triple Whale on Lucky for two weeks | M | Shopify connected. Not tested on a store. |
| Email revenue from Klaviyo and cost rates from Brand settings when there is no Triple Whale | S | Klaviyo key. |
| Journeys: nightly warehouse pull for paths and next purchases | S to M | No new access (account-health/worker/src/stratdata.js:58). Triple Whale brands only. |
| Full funnel page: Whole funnel, Website steps, Path to purchase, plus a 'Works with other channels' card on each platform Overview | M | The nightly pull; GA4 for website steps. |
| Customers as four tabs, with What they buy next (ranked rows) and days between orders | M | The nightly pull. Order gaps are already computed (profit/worker/src/worker.js:1358). |
| One customer timeline from an order row | M | customer_journey_table; the query is not proven yet. |
| Amazon page for Bonk from Triple Whale: Overview, Products, Campaigns, Hamza's weekly plan, an Amazon goal field | M | Read Triple Whale's ads_table. Check first whether Amazon ad spend is already inside Bonk's MER. Whether Triple Whale holds Amazon data per campaign for other brands is not checked. |
| Platform workspaces for Meta and Google: re-home the existing pages as tabs, platform and tab in the link and title, jump row, status chip, weekly plan line | M | Mostly a re-home (gameplan.md:183-185). |
| All platforms: Side by side, Live now with 'Also live' strip, Top ads as a row per platform, Changes made, with All / Meta / Google filter chips | M | New merged lists. Amazon is not in the data door yet (profit/worker/src/hub.js:76). |
| TikTok one-page 'totals only' view, the 90-day show rule, the show-early switch in Integrations | S | Triple Whale totals. |
| Suggestion counts per platform on Home and agency Today; agency rail opens on the person's own platform | S | Team roles from checkin.js:42-45. |
| Meta learning status and the 50-ad count; Google impression share; Google goal shown on Google Suggestions | S each | Access already held. Vendor docs not opened in this round. |
| Google Top ads on Triple Whale sales per ad, so All platforms can rank ads together later | S to M | Data is in tw_ad_attr, unused (round3/platform-coverage.md:60). |
| Decide the Google write path before drawing an Approve button on search-term fixes | S | Today only campaign on/off and budget work from a screen (round3/platform-coverage.md:73). |
| Email & SMS as four tabs, flows against campaigns taken from Klaviyo | S to M | Klaviyo. First-time against returning per send, Forms and segment growth are later reads. |
| Ask page (Ask, Recent, Saved charts), page-aware 'Ask Locus AI' button, 'Read this for me' per chart, one AI name everywhere | M | The name from Cole. Plan item S15 already merges the pieces (gameplan.md:604). |
| The look: tokens, then buttons, menu and top bar, then charts; redo the mocks on saas-look.css and cut the text per the page rules | S, M, M, then S per mock | Live button and top bar classes were not traced. Check Safari and a phone. |
| Word changes across mocks, plan files and live help text | S | The list above. |

## Open for Cole

- What is the AI called? 'Locus AI' is a placeholder on the button, the pill and Suggestions.
- Does a client login get the Ask Locus AI chat, or only 'Read this for me' on charts? A client mode exists in code; the plan kept it team only.
- TikTok: finish the developer app, or keep Triple Whale totals only? Only Grunk spent last week ($317).
- Is Amazon becoming a service for more brands (Lucky, and Veterinary Formula at $21,601 a week if Synergy becomes ours)? That decides the Data Dive upgrade to $149 and Amazon's own approvals.
- Has Shopify answered the Nov 15 app review? It comes to your email, and it gates everything for brands without Triple Whale.
- For Hamza, not Cole: does he use Data Dive and whose Amazon account is linked; who runs Amazon ads for Dartee and Veterinary Formula; can Seller Central join Triple Whale without double counting.

## Disagreements resolved here

- Structure: workspaces, not the rail. Two judges of three, and the rail reaches 35 to 46 rows.
- Meta tabs: 6 for the team, 4 for a client. Meta checks is a block on Overview, not a seventh tab.
- Depth: Suggestions uses one status filter, not sub-tabs; its settings live in Brand settings > Goals. Top ads uses a By ad / By angle toggle. Nothing is three levels down (gameplan.md:129).
- Money leaks stays as a client page under Business. The tone of the name was flagged in round 2 and is not retested here.
- Show a platform on 90 days of spend, not 30: Veterinary Formula's TikTok was $0 one week and $252 the week before, so 30 days would make pages flicker.
- Accent B and light mocks with a dark toggle. Both are taste; cobalt and dark are one attribute away.
- 'Business' over 'Results'.
- No sentence under charts by default (welltv-visual over saas-look).
- The rail shares the page grey per the rendered demo, not the dark rail welltv-visual floated.

## Not checked

- No mock or live screen was opened; six tabs on a phone is untested.
- Whether Triple Whale holds Amazon or TikTok data per campaign beyond Bonk's Amazon.
- Shopify last click per ad and visit paths: from Shopify's docs only.
- Ask Locus answer quality today, and on a brand without Triple Whale.
- Code line numbers are carried from the round 3 reports; I did not re-open the code.
