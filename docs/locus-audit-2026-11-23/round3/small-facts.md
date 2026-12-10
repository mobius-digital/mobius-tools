# Round 3: four small facts (2026-11-24)

Read only. Nothing was changed in any system. Paths are from the repo root. "AH" = `account-health/worker/src`.
Where I did not check something, it says so.

## Short answers

1. **"System status" is not Meta only.** It watches 6 platforms by feed (Meta, Google Ads, Shopify, Pinterest, OpenAI, Claude), links out to 7 more, and carries a daily check of Locus itself. Honest two-word name: **Platform status** (the name it has today). "Meta status" would be wrong for the page, but right for a small chip inside a Meta section.
2. **"Protected ads" is the sale-end switch-off.** One sentence: you list a sale or limited drop and the tag its ads carry; when it ends or sells out, Locus turns those ads off and stops anyone, the AI included, turning them back on until a person reopens it. Best name: **Turn off ads when a sale ends**.
3. **One "ask anything" chat already exists and is strong.** On screen it is "Ask Locus". In settings and logs the same thing is "the Strategist". There are about 20 AI surfaces under 6 or more names. Pick one name: **Locus AI**. Suggestions are part rules, part AI, so label the page "Suggestions" with "from Locus AI" on it and a chip per row.
4. **"Lifetime value" appears as a label in 2 mock places and 3 plan files**, plus 2 lines of help text in the live app. List in section 4.

---

## 1. "System status" (today: Tools > Platform status, code id `pulse`)

### What it covers

The list of platforms is one array, `AH/pulse.js:14-30`.

**Read by machine every 5 minutes (6):**

| Platform | What is checked | Line |
|---|---|---|
| Meta Ads | 11 Meta services: Ads Manager, Marketing API, Graph API, catalog, shops, Audience Network, login, WhatsApp Business API, IG boost and two more | `AH/pulse.js:15-16` |
| Google Ads | Open incidents on Google's own ads status feed | `AH/pulse.js:17` |
| Shopify | 10 parts: Admin, Checkout, Storefront, API, POS, Reports, Support and others | `AH/pulse.js:18-19` |
| Pinterest Ads | Its status page | `AH/pulse.js:20` |
| OpenAI / ChatGPT | Its status page | `AH/pulse.js:21` |
| Claude / Anthropic | Its status page | `AH/pulse.js:22` |

**Link only, no check (7):** Microsoft Ads, TikTok Ads, LinkedIn Ads, Snapchat Ads, X Ads, Amazon Ads, Apple Search Ads (`AH/pulse.js:23-29`). The page footer says the same: they "publish no machine feed, so they show their status page link" (`profit/desk.js:1385`).

**Slack alerts fire for only three:** Meta, Google Ads, Shopify (`AH/pulse.js:33`). They go to #outages with a "Send to all clients" button (`AH/pulse.js:34`, `173`).

**Also on the same page:** the "Locus itself" card, a daily check that every Locus page loads its data, the connections work and the data is fresh (`profit/desk.js:1378` `puSmoke`, `profit/desk.js:1389-1391`, engine `AH/smoke.js`).

**What the page says at the top:** "Meta, Google Ads and Shopify are all working" or which one has a problem (`profit/desk.js:1343-1345`). The in-app help line is "Is Meta, Google or Shopify having a problem right now" (`profit/index.html:3283`).

### Is it Meta only?

No. Meta is the first and biggest block (11 of the services), but Google Ads and Shopify are checked and alert the same way.

### Why Cole may have read it as Meta only (a guess)

The mock only shows the words "System status" as a menu link that goes nowhere (`docs/locus-audit-2026-11-23/mocks/project/AgencyToday.dc.html:53`, `href="#"`). There is no mock of the page. So he judged the name, not the page. I did not find a mock screen that shows it as Meta only.

### What the plan says

- Plan: Mobius > "System health" with sections Status and Integrations (`gameplan.md:161`, `gameplan.md:909`).
- Round 2 changed it to "System status" with sections Outages and Integrations (`round2/round2.json:46`). The word "Outages" was marked a guess there.
- The live page still says "Pulse" in the body and footer, a name that was retired on 11-06 (`profit/desk.js:1331-1332`, `1350`, `1385`; `AH/pulse.js:1`).

### Honest two-word names

| Name | Verdict |
|---|---|
| **Platform status** | Best. It is today's name, it is what the page is, and it is the word on the Slack card link (`AH/pulse.js:170`). |
| Platform outages | Fine if the Integrations section is split off. |
| Meta status | Wrong for this page. Right as a chip inside a Meta section. |
| System status | Vague. "System" reads as Locus, but most of the page is about other companies' platforms. |

### How this fits Cole's "separate the platforms" ask

Keep one page (Platform status) under Mobius. Inside each platform section, show that platform's own line from the same data: "Meta status: working", "Google status: working". Shopify's line goes on the whole-business view. Amazon and TikTok can only show a link today (`AH/pulse.js:24`, `28`).

---

## 2. "Protected ads" (Suggestions > Settings)

### What it really is

Today it is a button called **Drops and sales** on the Suggestions page (code name Buyer list), `profit/buyer.js:307`. It opens a pop-up (`profit/buyer.js:850`). The engine is `AH/drops.js`.

How it works, from the code comment (`AH/drops.js:1-12`):

- A brand lists its one-time sales and limited drops. Each has a name, the tag its ad names carry (for example "[SALE BF]"), optional products, an optional end date.
- When one is marked ended or sold out (by button, by the end date passing, or by stock hitting 0 in Supply), Locus pauses every Meta ad set and ad whose name has that tag.
- It then locks each one. A locked ad is never suggested back on, and a turn-on is refused, for people's Suggestions and for the AI, until someone reopens the sale.
- Reopening turns nothing on. A person does that.

Why it exists: "a top performer from a one-time sale (Black Friday, the Masters, a limited drop) must never be suggested back on" (`AH/drops.js:3`).

It is Meta only (it uses the Meta write path, `AH/drops.js:7`, `25`). Team only (`AH/drops.js:17`).

### The name trail

- Today: "Drops and sales" (`profit/buyer.js:307`).
- Plan: "Ads that end with a sale" (`gameplan.md:287`, `gameplan.md:892`).
- Round 2 label test called that one "Odd" and offered "Sale ads" (`round2/label-test.md:138`, `247`).
- Round 2 final: "Protected ads" (`round2/round2.json:81`), shown in the word mock (`mocks/project/Words.dc.html:100`).

"Protected" is the wrong way round. The setting does not protect ads. It keeps them off.

### One plain sentence

"Tell Locus when a sale or limited drop ends, and it turns that sale's ads off and keeps them off until you say otherwise."

### Three clearer names

1. **Turn off ads when a sale ends** (my pick: it says what happens)
2. **Sale and drop end dates**
3. **Ended sales: keep ads off**

Under any of them, one helper line: "Locus AI will never suggest turning these back on."

---

## 3. Where AI lives in Locus today

### 3.1 Every AI surface found

Found by searching for every file that calls the model (list at the end of this section). Rows marked "not read" call the model but I did not open the code to see what for.

| # | Surface | Name on screen today | Where (screen) | Where (engine) |
|---|---|---|---|---|
| 1 | The chat, desktop | "Ask Locus" (box says "Ask anything, or jump to a page or brand", Ctrl K) | `profit/index.html:2379` | `AH/strategist.js:1886-1888`, route `AH/worker.js:8699` |
| 2 | The chat, phone | "Ask" button, "Ask Locus anything" | `profit/index.html:2408`, `profit/phone.js:285` | same engine |
| 3 | Ask from a line on a page | "Ask Locus about this" | `profit/v4.js:38` | same engine |
| 4 | The chat in Slack (tags and DMs) | Posts as "Locus" | Slack | `AH/strategist.js:1888` (`slackName: 'Locus'`) |
| 5 | Client login chat (limited tools) | same Ask box | same | `AH/clients.js:391`, `AH/worker.js:8671`, tools `AH/strategist.js:1916` |
| 6 | Suggestions: the morning read | "Morning read" ("one AI read per brand before the post, up to $5 a day") | `profit/buyer.js:917` | `AH/buyerai.js:14-20`, `555` |
| 7 | Suggestions: the answer when you disagree | no name | Suggestions row | `AH/buyerai.js:9-13` |
| 8 | Monday account review | "Monday account review" | `profit/strategist.js:49` | `AH/review.js:117` |
| 9 | The read on Home and the agency board | "AI read across brands", "AI reads it" | `profit/v2.js:1109`, `768` | `AH/worker.js:1175`, `1216`, route `9405` |
| 10 | Day check verdict, and "was it everyone" web search | Day check | Home > Day check | `AH/worker.js:9401`, `AH/market.js:173` |
| 11 | Daily brief and weekly or monthly report wording | "Rewrite with AI" | `profit/index.html:3421` | `AH/worker.js:10809` |
| 12 | Change log summary | "Summarise with Claude" | `profit/meta.js:817` | `AH/worker.js:10834` |
| 13 | Scheduled questions | "Ask the Strategist this every Monday" | Dashboards | `AH/askschedule.js:1` |
| 14 | Meeting notes from Fireflies | "Locus read" | `profit/index.html:4998`, `profit/actions.js:601` | `AH/meetings.js:1` |
| 15 | Ad picture tags (format, hook, person, offer) | no name | Top ads cards | `AH/creative.js:91` |
| 16 | Ideas bot: Slack idea to draft brief | no name on screen | Slack | `AH/ideas.js:1`, `828` |
| 17 | Brand research and drafts | "AI drafts", "AI reads the website, finds the competitors" | `profit/brand.js:1628`, `1691` | `AH/research.js:1` |
| 18 | Brand voice interview and copy desk | Voice, Copy | Brand file | `AH/voice.js:1` |
| 19 | Studio | "AI ads" | `profit/index.html:2338` | `AH/studio-ai.js:1` |
| 20 | Nightly memory tidy | none (background) | none | `AH/stratmem.js:183` |
| 21 | Settings page for all of it | "The Strategist" | `profit/strategist.js` (card at line 49) | |
| 22 | Change log line for an AI change | "the Strategist, approved by <who>" | Changes | `account-health/CLAUDE.md` (metawrite section); not re-read in code today |

Also call the model, not read: `AH/leaks.js`, `AH/leakctx.js`, `AH/callscreen.js`, `AH/actions.js`, `AH/assets.js`, `AH/blocks.js`, `AH/boardauto.js`, `AH/contract.js`, `AH/prodwork.js`, `AH/social.js`, `AH/socialpost.js`, `AH/skill.js`, `AH/studio-video.js`, `AH/checknow.js`, `AH/asana-brand.js`.

### 3.2 The naming problem

One AI, at least six names on screen: Ask Locus, Locus, the Strategist, Morning read, Locus read, AI read, "Claude" (`profit/meta.js:817`), AI drafts, AI ads. "Strategist" is also a job title for Ahsan and Noma on screen (`profit/actions.js:26`), so it reads as a person.

### 3.3 Does one "ask anything about this brand's data" chat exist?

**Yes.** Ask Locus is one engine on every surface (`AH/strategist.js:1886`). It knows which brand you are on from the screen or the Slack channel (`account-health/CLAUDE.md`, "Context per answer").

**What data it can reach:**

- 37 named views of Locus data (`AH/strategist.js:427`): overview, store, customers, creatives, tests, changes, plan, google_ads, tiktok_ads, klaviyo, website, search, survey, stock, calendar, leaks, market, integrations, brain and more.
- Customers: "what they do next", repeat rate, revenue by 1st, 2nd, 3rd order, from 400 days of Triple Whale orders (`AH/strategist.js:458`).
- Orders with their click journeys (`AH/strategist.js:137`). This is the "clicked this ad, then this ad, then bought" data Cole asked about. The chat can query it. No screen draws it. I did not test a journey question.
- Triple Whale's full warehouse: line items, discount codes, bundles, years back (`AH/stratdata.js:3-5`).
- Any Locus page's data through `locus_get`, Slack search, live Meta, Klaviyo, the web (`AH/strategist.js:1913`).
- It can also act: every change is a card a person approves (`account-health/CLAUDE.md`, "THE STRATEGIST CAN CHANGE THINGS").

**How good:**

- Model: Opus 5.5 by default (`account-health/CLAUDE.md`, "Viktor-grade" section).
- The one live test on record: 2026-10-09, a question that needed a Slack thread, a public page and a route, answered per item, $0.61, 53 seconds (same section). Cost after the 10-10 trim: about $0.08 to $0.30 a question (same file, "Strategist cost pass").
- **I did not run a question today**, so quality now is not checked by me.

**Weak points against Well/AI:**

1. It has no home in the menu. It is a box in the top bar. WelLTV gives it a menu group "Ask" with Well/AI, Reports, Saved reports (`round2/welltv-x.md:9`).
2. Saved answers live somewhere else under another name (Reports > Dashboards), and past chats under a "Chats" button. The plan already fixes this: one Ask page with Ask, Recent, Saved charts (`gameplan.md:604`, item S15; `gameplan.md:164`).
3. Order and customer answers lean on Triple Whale (`AH/strategist.js:137`, `458`; `AH/stratdata.js:3`). For a brand without Triple Whale the chat likely has little order data. This is a guess from the code; I did not test a brand without it.
4. WelLTV says "every answer traced to your live data" and returns tables (`round2/welltv-x.md:32`). Locus shows cost and steps under an answer, not a source line. Not checked on screen.
5. The plan keeps Ask away from client logins (`gameplan.md:1264`), though the code already has a client mode (`AH/clients.js:391`).

### 3.4 Five names for Mobius's AI

| Name | Note |
|---|---|
| **Locus AI** | My pick. The app is Locus, the button already says Ask Locus, Slack already posts as Locus. Reads like "Well/AI". |
| Ask Locus | Keep as the button and menu group name, as today. |
| Mobius AI | Good if the agency name should lead for clients. |
| Locus Analyst | Says what it does. Longer. |
| Strategist | Today's inside name. Avoid: it is also Ahsan's and Noma's job title on screen. |

Suggested set: the thing is **Locus AI**. The menu group is **Ask**. The button is **Ask Locus AI**. Every other name in 3.2 becomes "Locus AI".

### 3.5 How "Suggestions" should be labelled

Fact first: a suggestion is not always from the AI. Rows start from fixed rules (Scale, Cut, Trim, Refresh; `AH/buyerlist.js:6-8`, rules in the `ad-calls-v2` note). Then one AI read per brand each morning says keep, change or drop for each rule row and adds what the rules miss (`AH/buyerai.js:14-20`). Rows it adds are marked "from the morning read" (`AH/buyerai.js:20`).

So:

- Menu word stays **Suggestions**. Add a small "AI" mark beside it.
- Page title: **Suggestions from Locus AI**.
- One line under it: "Locus AI reads every ad each morning against your goals. Nothing changes until you say yes." (The mock's line today says "Locus suggests", `mocks/project/Suggestions.dc.html:95`.)
- Chip on each row: **Locus AI** or **Your ad rules**, so it is honest about which one made it.
- "Why this suggestion" (`mocks/project/PhoneSuggestions.dc.html:142`) becomes **Why Locus AI suggests this**.
- "Morning read" goes away as a name.

---

## 4. "Lifetime value" to "LTV"

Cole's rule: say "LTV".

### Mocks (labels to change)

| File:line | Today | Change to |
|---|---|---|
| `mocks/project/Customers.dc.html:100` | tab "Lifetime value" | "LTV" |
| `mocks/project/Words.dc.html:91` | word-test options "Lifetime value" or "Cohorts" | "LTV" (make it the pick) |

No other mock file has the words "lifetime value" (searched all 14 `.dc.html` files, any case).

### Menu and plan files (so the next mock gets it right)

| File:line | Today | Change to |
|---|---|---|
| `round2/round2.json:56` | Customers sections final: "Overview, Lifetime value, Repeat orders" | "Overview, LTV, Repeat orders" |
| `gameplan.md:177` | Customers sub tabs: "Overview, Cohorts, Repeat orders" (never updated to round 2) | "Overview, LTV, Repeat orders" |
| `gameplan.md:544` | "Overview / Cohorts / Repeat orders" | same change |
| `gameplan.md:254` | "Cohorts" to "By first month" | "LTV" or "LTV by first month" |
| `round2/names-analytics.md:145`, `196` | recommends "Lifetime value" | "LTV" |
| `round2/round2.json:55` | says "Customers" is clearer than "LTV" as the page name | No change needed. Cole did not ask to rename the page. |

`gameplan.md:57` already says "LTV to CAC".

### Live app text (not menu, found on the way)

| File:line | Text |
|---|---|
| `profit/index.html:5209` | "Lifetime value by cohort is the exception" (help text) |
| `profit/index.html:5210` | "the first order is the lifetime value" (help text) |
| `profit/callscreen.js:1163` | "lifetime value firms up from ..." |

No live menu label says "Lifetime value". Today's menu word is "Customers" (`gameplan.md:177`, column "from").

One care point: a first-time client may not know "LTV". A hover line "LTV = what a customer spends over time" covers it. That is my suggestion, not Cole's.

---

## Not checked

- No question was put to Ask Locus today. Quality is from the 10-09 record.
- No page was opened in a running Locus. On-screen names are from the front-end code.
- The 15 "not read" AI files in 3.1.
- Whether Ask Locus has useful order data for a brand without Triple Whale.
- Which mock screen, if any, made "System status" look Meta only to Cole.
