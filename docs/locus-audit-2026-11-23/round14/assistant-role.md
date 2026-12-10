# The assistant's place in the product (round 14, fact checked 2026-11-25)

## The answer in six lines

1. Locus is the app. Slack is one of four places a thing can land (Home list, bell, morning read, Slack). Nothing may exist only in Slack. The Slack app is an optional install.
2. Pulling a number, a date or a status should cost nothing. About 38% of the 328 logged questions (126) were that kind and cost $35.71. A tiny router model (about $0.0003 a question) plus a fixed query answers them.
3. The big model is kept for judgement: about 62% of questions, 67% of the money. Only that part is metered by the AI allowance.
4. Yes to MCP for customers: their own Claude or ChatGPT does the thinking, our tools give the data, every change comes back as a card that needs a tap inside Locus. It ships after org ids and per-person sign-in.
5. One rule for taps: reading is free; anything that changes an ad account, store, email tool or someone else's work needs one tap by a signed-in person; anything that reaches a client, moves money or changes access keeps its own button.
6. Order after Dec 1: free lookups (25 fixed questions), the tap rule in code, notices with a "where does this land" choice, then MCP.

## What the fact check changed (read this before acting)

Twelve claims the owner would act on were re-checked today against the code, the live database (read only) and public pages. Five were wrong or incomplete.

| # | Claim | Result |
|---|---|---|
| 1 | 328 questions, $107.04, Oct 9 to Nov 24 | [Checked: VERIFIED] Fresh read-only count on the live `strat_run` table today: 328 rows, $107.04, first Oct 9, last Nov 24. |
| 2 | 205 of 328 came from Slack; every one ran Opus 5.5 at medium | [Checked: VERIFIED] Same read: 205 Slack, 123 web, all `claude-opus-5-5 / medium`. |
| 3 | 9 questions were exact repeats inside 24 hours ($2.91) | [Checked: CORRECTED] It is 9 to 15 rows and $2.09 to $3.35, depending on how strict the match is (same brand or not, upper and lower case). Still only 3% to 5%. The conclusion (do not build an answer cache) stands. |
| 4 | List prices: Haiku 5.5 $0.10 / $0.50, Sonnet 5.5 $2 / $10, Opus 5.5 $4 / $20, Haiku 4.5 $1 / $5 per million tokens | [Checked: VERIFIED] Bundled Claude API price table dated 2026-11-03. One thing the first draft left out: Haiku 5.5 costs $0.50 / $2.50 on prompts over 100,000 tokens. The router call (about 2,000 tokens) is far under that. The live pricing page was not opened. |
| 5 | "The code still calls Haiku 4.5 for small jobs" | [Checked: CORRECTED] It is mixed. Six files already use Haiku 5.5 (AH/actions.js:83, blocks.js:113, boardauto.js:420, callscreen.js:53, social.js:27, socialpost.js:51). Nine places still use Haiku 4.5 at ten times the price, including the Slack reply gate (AH/worker.js:7835), the web check (AH/checknow.js:29), ad tagging (AH/creative.js:22, assets.js:28), contracts (AH/contract.js:115, :141), market chatter (AH/market.js:28) and report rendering (AH/stratmake.js:50). Moving those nine is a one-line change each. |
| 6 | "The minimum-off reminder is hard coded with one switch" | [Checked: CORRECTED] Half right. The on or off switch is one setting for the whole agency (AH/minoff.js:34), and it is already a tick box in Agency settings (profit/index.html:12898). The schedule (once a day from the morning hour) and the wording are fixed in code. But WHEN a minimum is due is not fixed: it uses each brand's own rules (days before it comes off, judge spend, judge days; defaults 7 days and $150, AH/asana-brand.js:737-747). So the owner's answer is: the timing is adjustable per brand today, the on or off is agency wide, the wording and hour are not adjustable. |
| 7 | The daily plan ask (`checkin.js`) was "not read" | [Checked: CORRECTED] Read today. One post each weekday at the morning hour. Adjustable in settings: the channel, the list of people and their roles, and an on or off switch (`checkinChannel`, `checkinPeople`, `checkinPost`). Fixed in code: weekdays only (AH/checkin.js:189), and the reminder DM four hours later to anyone with no plan (AH/checkin.js:49). |
| 8 | The private MCP door has 22 tools | [Checked: CORRECTED] 21 tools (AH/mcp.js:202-358, counted by script). The other line cites hold: shared secret or the admin token (mcp.js:46-58), every call made as the owner (mcp.js:66, :10-12), client and money routes refused by a path pattern (mcp.js:39, :72), one paragraph of instructions (mcp.js:375), empty resources and prompts (mcp.js:419-420), raw JSON results with no "this is data" label (mcp.js:416). |
| 9 | 663 routes across both workers | [Checked: VERIFIED] Live route list today says total 663. The generated file agrees: 515 on the main worker, 148 on the profit worker (AH/routes.js). |
| 10 | Direct apply is one flag the model sets on itself; four actions always show a card | [Checked: VERIFIED] ask/engine.js:947 (`asked_directly`), AH/allwrite.js:68 (the four: Klaviyo campaign schedule, Klaviyo flow status, Drive share, post to a client channel). Stronger than the draft said: the setting is `directActions: 'all'` (AH/strategist.js:1903), so every other action, including the generic "change anything" door, can apply with no card when the model sets the flag. |
| 11 | "Two facts disagree": can the assistant create a Meta campaign and edit Google keywords? | [Checked: CORRECTED] Both are true about different doors. The in-app assistant has `meta_create_campaign` in code since Oct 17 (AH/metawrite.js:775, wired in at :1242) and eight Google Ads write actions: status, budget, target, rename, keywords, keyword bid, negatives, ad text (AH/googlewrite.js:89-259). The door Claude Code uses (MCP) has no create-campaign tool, and its Google route only does campaign pause, resume and budget (AH/worker.js:8522). So the owner's notes describe Claude Code; the audit describes the in-app assistant. NOT VERIFIED: that these actions work against live accounts (testing one would be a write). Do not put "creates campaigns" on a product page until one supervised test passes. |
| 12 | The assistant answers in client channels today | [Checked: VERIFIED] A second way: the "is this channel ours" check includes a brand's client channel (AH/worker.js:8218) and any channel it has answered in before (worker.js:8223-8225). A code comment that says it "never speaks in a client channel" (AH/slackindex.js:18-19) is out of date. |

Smaller fixes found on the way:

- PLAN.md is at `round12/PLAN.md`, not the audit root. Lines 28 (SQL gate) and 56 (named, expiring MCP token per person) say what the draft cited. [Checked: CORRECTED path]
- The AI allowance proposed in billing.md is $20 a brand a month on Agency and $30 on Brand, pooled (round13/billing.md:403). The draft gave only $20. [Checked: CORRECTED]
- "Their subscription pays, they ask as much as they like" was too strong. Custom connectors need a paid Claude plan (a free plan gets one), ChatGPT limits full write-capable connectors by plan, and both have their own usage limits. Say "no per-question fee from us". [Checked: CORRECTED, from search summaries of claude.com/docs/connectors and help.openai.com article 12584461, not read line by line]
- "Every Slack message is stored 365 days back": 365 is how far the first backfill walks (AH/slackindex.js:23, :145). I found no delete-by-age rule in that file, so messages are kept with no end date. A sold app needs a stated limit. [Checked: VERIFIED, with that addition]
- Guests cannot tap a card in Slack. [Checked: VERIFIED, AH/worker.js:6606-6609]
- Cache: about 86% of input tokens were read from cache by my read of the table (the audit says 85.5%). [Checked: VERIFIED]
- 25 answers used zero tool steps, 49 used one or none. [Checked: VERIFIED, same read]

Marks: VERIFIED = read today (file:line, a live read-only query, or the page named). NOT VERIFIED = could not check, with the reason. Not repeated here: `round13/ai-audit.md` (what the assistant is told, costs, the ten fixes), `round13/moby.md` (Triple Whale's assistant), `round13/billing.md` (plans and the allowance), `round13/approvals.md` (Slack scopes and install steps).

Short names: AH = `account-health/worker/src`.

---

## 0. How the 328 questions were grouped

- The totals are verified (rows 1 and 2 above). The grouping is not: one reader, one pass, the first 105 characters of each question, no answer text (the table stores none). Every share below is an estimate, good to about 5 points. NOT VERIFIED by a second reader, and the fact check did not regroup them.
- The sums are right: the eight groups add to 328 and to $107.05. [Checked: VERIFIED arithmetic]
- Logged dollars run about 14% low (audit: one hour cache writes are under-priced). Shares are not affected.

| Group | What it is | Count | Share | Logged cost | Each |
|---|---|---|---|---|---|
| Lookup | One number, date, offer or status | 88 | 27% | $22.88 | $0.26 |
| Page link | "Where do I find the ads", "show ad 353" | 14 | 4% | $5.88 | $0.42 |
| Simple action | One clear change ("add to Asana as a new batch") | 24 | 7% | $6.95 | $0.29 |
| Thread follow-up | "?", "Check", "retry" | 29 | 9% | $6.13 | $0.21 |
| Check this batch | Pasted ad lines, "all good?" | 34 | 10% | $8.38 | $0.25 |
| Judgement | Analyse, plan, write, why did it drop | 112 | 34% | $45.44 | $0.41 |
| Multi-step action | "Turn off all the V1s" | 12 | 4% | $5.22 | $0.44 |
| Automatic | Monday review (11), scheduled questions (4) | 15 | 5% | $6.17 | $0.41 |

Inside the 88 lookups: about 29 are "what is the offer and when does it start or end", about 27 are work status, about 32 are numbers.

---

## 1. Slack for a paying customer

### The rule

Locus is where everything lives. Slack is a place Locus can deliver to and a place you can ask from. If Slack is never installed, nothing is missing.

This reverses the owner's Sept 7 rule, "everything needs to be done from either in the app or in Slack, I want both" (account-health/CLAUDE.md:78. VERIFIED). The new rule keeps one half: a Slack card is a view of a row in Locus, with working buttons. It drops the other: Slack no longer has to have everything, and nothing starts there.

### What the Slack app is

1. A delivery place the person chose. Each person picks per kind of notice: Home list, bell, morning read, Slack, or off. The owner picks for the shared channel.
2. A place to ask. Same assistant, same free lookups, same cards. The answer carries "Open in Locus".
3. Buttons that are taps. A Slack tap counts only when the Slack member matches a Locus login by email.

### What it is not

- Not required for sign-up, onboarding, the daily plan, approvals or reviews.
- Not a reader of the whole workspace. Today it stores every message in every brand channel with no end date (see the fix list above). For a sold app: opt in per channel, with a stated limit.
- Not the owner posting as himself. The personal user token goes (AH/mcp.js:174. VERIFIED). The app posts as the app.
- Not a second settings screen. Switches live in Locus.

### Client channels

- Brand edition: there is no client, so no client channel.
- Agency edition, three rules:
  1. Off by default per brand. The agency owner turns on "post to the client channel" and picks which kinds.
  2. Every post there is a card first, tapped by the team. This already holds for the assistant (row 10).
  3. The assistant does not answer in a client or shared channel. Today it does (row 12). The fix is audit change 6.
- A client who wants to ask gets a Locus login, free on every plan (round13/billing.md:18. VERIFIED), not a bot in a shared channel.

### What moves from Slack into the app

Each becomes a notice row in Locus first. Slack is one landing place.

| Today in Slack | In code | What is adjustable today | In the app it becomes |
|---|---|---|---|
| "Test minimum is due off" with a Take it off button | AH/minoff.js | On or off (agency wide). Timing per brand. Not the hour or the wording. (Row 6) | A row in the buyer's Home list with the same button. On or off per brand. |
| The daily plan ask | AH/checkin.js | On or off, channel, people. Not the weekdays or the 4 hour reminder. (Row 7) | A "My day" item per person. The owner chooses: hear every plan, or only a missing one. |
| Morning card and its thread | AH/morningcard.js (not read) | NOT VERIFIED | The morning read, in Locus, sent to Slack if chosen. |
| Creative review posts | Moving a card to Review posts to the internal channel (AH/mcp.js:252, AH/checkin.js:15-19. VERIFIED) | No switch seen | The review queue and the bell. |
| Day check, alerts, calendar reminders, smoke check | moved.js, alerts.js, calendar.js, smoke.js (not read) | NOT VERIFIED | Notices with a landing choice. |
| Asking the assistant | 205 of 328 asks came from Slack (row 2) | | The Ask box on every page, with the page as context. |

The owner asked "are they hard coded or adjustable". For the two rules read: partly adjustable, as the table says. For the third he named, a minimum put on every launched ad: NOT VERIFIED. `launch.js` sets no minimum (searched today), and I did not find where one is added.

---

## 2. Pulling data should not cost per question

### Today

- Every question runs Opus 5.5 at medium effort (row 2). Average $0.33 a question; a lookup averages $0.26 and takes about 22 seconds.
- Most of that is the prompt: a cold question carries about 56,000 tokens before the question is read (audit).

### The options, with what each would have served

**A. No model: a fixed command or pick list.** Type `/` in the Ask box and pick "Yesterday", "Top ads", "Offer and dates", "Brief status". Cost $0. At most 102 questions (31%); in practice far fewer, because people type free sentences. Build it, because it uses the same fixed queries as B. NOT VERIFIED that people would use it.

**B. A tiny router model, then a fixed query. Code writes the answer.** This is the free path. Ship it first.
- One call to Haiku 5.5 with the list of about 25 fixed questions, the brand list and the sentence. It returns which question, which brand, which dates, or "none". Code runs the query and writes one line plus a link.
- Cost: about 2,000 tokens in and 150 out. 2,000 x $0.10 / 1,000,000 = $0.0002. 150 x $0.50 / 1,000,000 = $0.00008. About $0.0003, so a thousand questions cost about $0.30. [Checked: VERIFIED arithmetic and prices. The size of the call is an estimate until built.]
- Would have served 88 + 14 + 24 = 126 questions, 38%, which cost $35.71 (one third of the bill) and would cost about $0.04. Expect 30% to 35% in real use, because the router will say "none" on some.
- Speed target: under 2 seconds against 22 today. NOT VERIFIED until built.
- "None" goes to the big model as today. Nothing is lost.

**C. Cached answers.** 3% to 5% of questions (row 3). Not worth building. Worth doing one level down: keep each fixed query's result for 10 minutes.

**D. The page answers it.** Every free answer ends in a link that opens the right page with the number lit up. Part of B, not a separate build. NOT VERIFIED that profit/v5 pages can open on one highlighted number (only checked that Ask exists there: profit/v5/STATUS.md:135, :234. VERIFIED).

**E. The big model for judgement.** 112 + 34 + 12 + 29 + 15 = 202 questions, 62%, $71.34, 67% of the money. This is what the allowance meters.

**A possible middle lane: Haiku 5.5 doing a whole lookup with tools.** Input is 40 times cheaper than Opus 5.5. Even with today's 56,000 token prompt a cold answer is about one to two cents. Quality is unknown. It needs the audit's eval set first. NOT VERIFIED.

### The design

```
question
  -> slash command or button?  yes -> fixed query -> code writes the line + link      $0
  -> router (Haiku 5.5)        match -> fixed query -> code writes the line + link    $0.0003
                               action -> a card with one tap (no big model)           $0.0003
                               none  -> big model, metered by the allowance           $0.10 to $0.90
```

Rules:
1. The fixed answer is written by code, so a number cannot be made up. One line: the number, the period, the source, a link.
2. Each fixed question limits itself to the person's brands inside the query. The router never sees data.
3. If the data is missing the line says so ("No offer is on the calendar for Cyber Monday. Add it"). It does not fall through to the big model to guess.
4. Under every free answer: "Ask for more" sends the same question to the big model. The person chooses to spend.
5. Log which lane answered, in `strat_run`, so next time the shares are measured.

### The first 25 fixed questions (from the 88 real ones)

- Numbers: revenue, spend, MER, new customers, CPA for a brand and period. Top ads by spend or ROAS. A campaign's budget and end date. Cost per lead. Gross margin. New against returning share.
- Offers and dates: the offer for a sale phase, start and end, landing page link. These are free only if the offer is typed into the calendar once.
- Work status: briefs due this week, who has a card, its due date, has it a Frame link, did it launch, what is waiting for review.
- Agency only, owner or admin: did a client pay, their retainer, what is left in onboarding.

### Price tiers

Free lookups can be unlimited on every tier: each costs a thirtieth of a cent. Tier on the big model's allowance and on images, video and deep analysis.

---

## 3. MCP: the customer's own Claude or ChatGPT

### What exists

Row 8 above. It is a good private tool for one owner: one shared secret, no person behind it, every call made as the owner, a write door with no card. None of it can be handed to a customer as is.

### Should customers get one: yes

- The customer's own AI plan does the thinking. Our cost is a database read. No per-question fee from us.
- Triple Whale's MCP is read only (round13/moby.md:76. VERIFIED there). Ours would read and propose changes.
- Same idea as Slack: another place to ask from. Locus stays the app.

### What it needs before a customer touches it

**Sign-in per person, per org.**
- The AI app sends the person to a Locus consent page. They sign in, pick what to allow, and the AI app gets a token that is theirs, expires, and can be revoked in Locus settings.
- Cloudflare publishes a sign-in library for Workers built for this (`@cloudflare/workers-oauth-provider`, version 1 announced 2026-10-01, with client registration and token handling). [Checked: VERIFIED that it exists and what it covers, from a search summary of developers.cloudflare.com and the GitHub readme. NOT VERIFIED that it fits this worker.]
- Claude's connectors accept sign-in with automatic client registration. ChatGPT accepts sign-in too and wants refresh tokens. [Checked: VERIFIED from search summaries of claude.com/docs/connectors/building/authentication and OpenAI's developer mode page. Read both pages in full before building.]
- Depends on two items already planned: org ids on the data, and a named, expiring token per person (round12/PLAN.md:56).

**Scoped to brands.**
- A token carries the person, org, role and brand list. Every tool call goes through the guard a client login uses today (AH/brandguard.js exists; account-health/CLAUDE.md:1403. VERIFIED as written there, guard code not re-read).
- No "read any route" tool and no SQL tool for customers. About 20 named tools.

**Writes are cards that need a tap in Locus.**
- An outside model is not ours. It may have read a web page that told it to pause everything. So no MCP tool changes anything.
- A write tool is named `propose_...`. It returns "Card made: pause 8 ads in Early Black Friday. Open in Locus to apply". The card says who and which AI proposed it, shows before and after, and expires in 24 hours. Today's guards still run at the tap.
- ChatGPT treats any tool not marked read-only as a write and asks its own user to confirm. So mark every read tool read-only, or customers get a confirm box on every lookup. [Checked: VERIFIED from a search summary of OpenAI's developer mode page.]
- Client sends, money and access changes are not offered as tools.
- Outside words in a result (client messages, ad copy) are wrapped and labelled as data. No raw Slack text by default.

### What we lose, and how to keep most of it

Lost: the playbook (about 13,800 tokens, audit), the answer-first voice, brand memory, and any way to see whether answers were good.

Kept by:
1. Server instructions, about ten lines of house rules (revenue and ROAS are Triple Whale's; judge the ad set first; never state a number a tool did not return; a change is a proposal).
2. Prompts: the playbook as jobs the person picks ("Weekly read", "Media buying call", "Check this batch").
3. Resources: the brand brain, the ad call rules, the brand's goals.
4. Judgement inside the tool. The ad call rules already run in code. A tool that returns "Cut: 3x goal spent, no sales" carries the playbook in the answer. This is the strongest, because it does not depend on the outside model obeying.

Claude's help article says it supports tools, prompts and resources. For ChatGPT I found tools only; nothing on prompts or resources. [Checked: VERIFIED for Claude by search summary; NOT VERIFIED for ChatGPT.] So build on tools and instructions (item 4 first), and treat prompts and resources as a bonus for Claude.

### Selling it

One line: "Use your own Claude or ChatGPT with your data. No per-question fee from us. Every change waits for your tap."

Two cautions for the sales page and the terms:
- Their data goes to their AI provider under their own plan's terms. Say so on the consent page.
- The customer needs a paid AI plan, and ChatGPT limits write-capable connectors by plan (sources disagree on which plans; check before promising ChatGPT).

Tier idea: read-only MCP on every tier, "propose changes" from the middle tier up. Owner's call.

---

## 4. "It should be able to do almost everything Locus can"

### Today

- The app: 663 routes (row 9).
- The assistant: 109 named actions (audit) plus one generic door, `locus_write`, that can send any write to any route except a pattern of client and money routes (AH/strattools.js:84 and :201. VERIFIED).
- So by reach it already can. What is wrong is the tap rule (row 10), and that the generic door is how many things get done.

### Where the assistant is behind the app

- No named action, so it finds the route itself, slowly: production cards, creator pages, Studio beyond starting a batch, client logins, requests, launch to Meta, brand settings, social posting, the new client flow. (Taken from action names against route groups, not from reading each page. NOT VERIFIED page by page.)
- Blocked on purpose, keep blocked: sending to a client, anything that moves money, Klaviyo sending at once.
- Should never go through chat: pasting keys, changing access, deleting a brand, billing.
- Creating Meta campaigns and editing Google keywords: in the code, untested by this check (row 11).

### The rule for taps

| Level | What | Tap |
|---|---|---|
| 0. Read | Any number, list, page, search | None |
| 1. Yours | Things only you see or that are undone in one click: a reminder, a note, a draft, your own task, a new brief card | None. Shown as "Done. Undo" |
| 2. Changes the business | An ad account, the store, the email tool, the calendar, budgets, another person's task | One tap by a signed-in person whose role allows it. Many of one kind are one card ("Do all 8") |
| 3. Reaches outside or cannot be undone | A message to a client, money, access, connections, deleting | Not the assistant's. It links to the button in Locus |

Four riders:
1. An automatic run never applies level 2. It makes cards.
2. A request through MCP never applies level 2.
3. If outside text was read in the same answer, level 2 is a card even when rider 4 is on.
4. One owner switch per org, off by default: "apply my own typed pause and budget changes under 50% without a tap". This is what Mobius has today, wider (row 10). A paying customer has to turn it on, and it applies only to the person who typed, never in a shared channel.

For builders: a new page is not done until its actions are named actions with a level.

---

## 5. What ships first

Nothing here edits a Black Friday file. Steps 1 to 3 are safe before Dec 1.

**Now, small**
1. Add four columns to `strat_run`: the answer text, its word count, the tool names, which lane answered. Size S.
2. Close the SQL gate on the key tables (round12/PLAN.md:28). Size S.
3. Move the nine Haiku 4.5 calls to Haiku 5.5 (row 5). Ten times cheaper. Size S. Check the model migration notes first: Haiku 4.5 code can break on 5.5 where it sets thinking or sampling options.

**First build after Dec 1: free lookups** (size M)
4. The 25 fixed questions as stored queries with the person's brand limit inside each.
5. The router call in front of the big model, for the Ask box and Slack.
6. The `/` pick list and "Ask for more".
- Done when: a lookup answers in under 2 seconds for under a tenth of a cent, and a week of `strat_run` shows what share took the free lane.

**Second: the tap rule in code** (size M)
7. Give every action a level. Direct apply stops being the default; add the org switch. This is audit change 6 with a product rule on top.

**Third: notices with a landing choice** (size M to L, shared with the automations work)
8. One notice table. Each Slack post writes a notice first. Start with minimum due off, the daily plan, the morning card.

**Fourth: MCP for customers** (size L, needs org ids and per-person tokens)
9. Sign-in and consent page, about 20 read tools through the brand guard, `propose_` tools that make cards, ten lines of instructions. Test in Claude and ChatGPT.

**Later**
10. A new installable Slack app with the small scope set (round13/approvals.md).
11. Named actions for the pages reached only through the generic door.
12. The small-model middle lane, after an eval set exists.

---

## Decisions only the owner can make (yes or no)

1. Is Slack an optional install for paying customers, with nothing that exists only in Slack? (Replaces the Sept 7 "I want both" rule.)
2. Should the sold Slack app stop storing channel messages unless a customer turns it on per channel, with a stated time limit?
3. Should the assistant stop answering in client and shared channels?
4. Are free lookups unlimited on every tier, with only the big model metered?
5. Is one code-written line plus a link acceptable for lookups, with "Ask for more" for the long version?
6. Should customers be able to connect their own Claude or ChatGPT through MCP?
7. If yes: read-only on every tier, "propose changes" from the middle tier up?
8. Do all changes through MCP need a tap inside Locus, no exceptions?
9. For paying customers, is one tap the default for anything that changes an ad account, store or email tool, with direct apply as a switch the owner turns on?
10. Does Mobius keep direct apply on for itself?
11. Should pasting keys, changing access and billing be closed to the assistant for good?
12. May the nine Haiku 4.5 calls move to Haiku 5.5 now (step 3)?

---

## Still not verified

- The group shares: one reader, first 105 characters, about 5 points either way.
- Real dollars: all figures are the app's own price table on logged tokens (about 14% low per the audit).
- The live Anthropic pricing page (prices are from the bundled table dated 2026-11-03).
- The size, speed and miss rate of the router call; whether people would use a pick list; whether Haiku 5.5 handles follow-ups well.
- Claude and ChatGPT connector rules: read through search summaries only. Which ChatGPT plans allow write-capable connectors is unclear.
- Whether Cloudflare's sign-in library fits this worker.
- Whether profit/v5 pages can open on one highlighted number.
- Where a minimum is put on each launched ad. The morning card, day check, alerts and smoke check files were not read.
- Whether campaign create and Google keyword writes work against live accounts.
- Which pages have no named action, page by page.
- The brand guard code itself (cited from the code notes, not re-read).
