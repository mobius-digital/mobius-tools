# Round 16 audit: AI and what it costs (2026-11-25)

Area: every place the old engine calls an AI model, what each call costs, how the cost is counted, and what could be answered by plain code for free. Nothing was changed. I read the copy of main only. No live route was called, read or write.

How to read the marks:
- VERIFIED = I read the line or ran a count on the code copy today.
- FROM ROUND 13 or 14 = an earlier file measured it on live data. I did not measure it again.
- ESTIMATE = my own sum from the code and the earlier measured numbers. Not on any bill.
- NOT VERIFIED = I could not check it. The last section says why.

Short names: AH = `account-health/worker/src/`, ENG = `ask/engine.js`, PW = `profit/worker/src/`.

This file builds on `round13/ai-audit.md` (the assistant's prompt, cache, safety, live cost) and `round14/assistant-role.md` and `tiers.md` (the lookup split, October cost by kind). It does not repeat them. Three things changed in the code since those were written, and all three are in main now: the cost line fix for one hour cache writes (ENG:528-545), a free lookup lane (`AH/lookups.js`, 907 lines), and a customer AI door (`AH/connectai.js`, 720 lines) plus an automations engine with an AI check step (`AH/automations.js`, 1,193 lines).

---

## 1. What is there, measured

### 1.1 The count

- 23 files in AH write their own raw call to Anthropic. About 30 call sites. VERIFIED by search for the API address.
- ENG has 2 more call sites (the answer loop at line 833, the Monday briefing at line 1640).
- There is no shared AI client. Each file builds its own headers, picks its own model, reads (or does not read) the token counts, and prices them with its own numbers.
- 3 different helper functions are all named `claude`: one in `AH/worker.js:1141`, one in `AH/research.js:149`, and the engine's `callClaude` (ENG:811). They take different options and behave differently.
- 4 AI vendors: Anthropic (all text), OpenAI (images, `AH/stratmake.js:42` and `PW/studio.js:29`), Google (Gemini video reading at `AH/ideas.js:80`, Veo video making at `AH/studio-video.js:27`), Higgsfield (video, key kept in table `p_studio_cfg`).
- 2 more paid helpers that are not models: a web page reader service (`AH/stratdata.js:114`) and a video download service (`AH/ideas.js:82`, priced at $0.00188 a download in line 95).
- 9 different model names are in use. VERIFIED by search: `claude-opus-5-5`, `claude-opus-5`, `claude-sonnet-5-5`, `claude-sonnet-5`, `claude-haiku-5-5`, `claude-haiku-4-5-20251001`, `claude-haiku-4-5`, `gemini-3.5-flash-lite`, `gpt-image-1` (plus two Veo models and whatever OpenAI vision model `PW/studio.js:151` finds).
- A second, older copy of the engine still sits in the repo: `marketing-hub/lib/ask/engine.js`, 986 lines against 1,699. VERIFIED.

### 1.2 Every AI call, one row each

Who starts it: P = a person in the app, S = a person in Slack, C = a timer (cron), W = a webhook.

| # | What | File | Model | Max out | Who | Cost counted where |
|---|---|---|---|---|---|---|
| 1 | The assistant (140 tools, loop of up to 12 or 16 rounds) | ENG:811, AH/strategist.js, strattools.js | Opus 5.5 medium by default | 20,000 | P, S | table `strat_run` |
| 2 | "Is this thread reply for the assistant" gate | AH/worker.js:7953 | Haiku 4.5 | 5 | S (every thread reply) | nowhere |
| 3 | Free lookup router | AH/lookups.js:609 | Haiku 5.5 | 300 | P, S | `strat_run`, kind `lookup` or `router` |
| 4 | Scheduled questions and tasks | AH/askschedule.js through the engine | Opus 5.5 | 20,000 | C | `strat_run` |
| 5 | Monday account review | AH/review.js through the engine | Opus 5.5 | 20,000 | C (off since Oct 12) | `strat_run` |
| 6 | Monday briefing | ENG:1640 | Sonnet 5 | 700 | C | nowhere |
| 7 | Nightly memory pass, one call per brand | AH/stratmem.js:200 | Sonnet 5.5 low | 6,000 | C (03:30) | nowhere |
| 8 | Analysis in a sandbox, PDF render | AH/stratmake.js:340 | Opus 5.5, Haiku 4.5 | 14,000 | inside an answer | added to the answer's cost |
| 9 | Image made inside an answer | AH/stratmake.js:129 | gpt-image-1 | n/a | inside an answer | answer cost; 60 images a day cap |
| 10 | "Do these pictures match these ads" | AH/stratdata.js:255 | Opus 5.5 | 4,000 | inside an answer | computed, no cache price |
| 11 | Morning AI read of the ad calls, one per brand | AH/buyerai.js:490 | Opus 5.5 medium | 16,000 | C (every morning) | settings `aiSpend:buyer:*` and a row per brand |
| 12 | "I disagree" talk on an ad call | AH/buyerai.js:209 | Sonnet 5.5 | 1,500 | P | same counter |
| 13 | Daily brief story, one per brand per day | AH/worker.js:2794 and 3002 | Opus 5 | 6,000 | C (hourly, at the brand's hour) | nowhere |
| 14 | Weekly and monthly report story | AH/worker.js:5106 | Opus 5 | 6,000 | C, P | nowhere (automations guess $ per report) |
| 15 | Day check verdict | AH/worker.js:1202 | Opus 5 | 4,000 | P | nowhere (client logins: flat $0.02) |
| 16 | Screen read and command center read | AH/worker.js:1223 | Sonnet 5.5 | 3,000 to 4,000 | P | nowhere; answer kept 1 hour per exact facts |
| 17 | Summary update ("summarise") | AH/worker.js:1483 | Opus 5 | 4,000 | P | nowhere (client logins: flat $0.05) |
| 18 | Scenario words to numbers | AH/worker.js:8490 | Haiku 4.5 | 900 | P | nowhere (client: flat $0.01) |
| 19 | Brand context written from the hub | AH/strategist.js:806 | Opus 5 | 2,500 | P | nowhere |
| 20 | Make angles | AH/strategist.js:1845 | Opus 5 | 6,000 | P or the assistant | nowhere |
| 21 | Brand research, 4 steps with web search | AH/research.js:273-472 | Opus 5, effort medium | 32,000 | P | a meter per run ($5 in, $25 out, $10 per 1,000 searches) |
| 22 | Brand voice (5 calls) | AH/voice.js | Opus 5 | to 32,000 | P | the research meter |
| 23 | Copy skill build (3 calls) | AH/skill.js | Opus 5 | to 32,000 | P | the research meter |
| 24 | Studio copy and checks (2 calls) | AH/studio-ai.js:182, 293 | Opus 5 | to 32,000 | P | `p_studio_ad.cost` |
| 25 | Studio motion prompt | AH/studio-video.js:320 | Sonnet 5.5 | | P | `p_studio_vid.cost` |
| 26 | Studio image | PW/studio.js | gpt-image-1 + a vision check | n/a | P | `p_studio_ad.cost` (flat guess per image) |
| 27 | Studio video | AH/studio-video.js | Veo ($0.05 or $0.15 a second, 8 seconds), Higgsfield | n/a | P | `p_studio_vid.cost` |
| 28 | Ideas pipeline: draft from a Slack thread | AH/ideas.js | Opus 5.5 (or Sonnet 5.5 "quick") | | S, queue | `idea_run.cost` |
| 29 | Ideas: line picker | AH/ideas.js:843 | Sonnet 5.5 low | 2,000 | S | `idea_run.cost` |
| 30 | Ideas: watch a video | AH/ideas.js:80 | Gemini 3.5 Flash-Lite | | S | `idea_run.cost` |
| 31 | Asana mirror: tag tests with angles | AH/asana-brand.js:593 | Opus 5 medium | 16,000 | C (hourly), P | tokens returned, no dollars |
| 32 | Asana mirror: layer, results, tidy angles, tidy concepts, tested check (5 calls) | AH/asana-brand.js:558-1323 | Opus 5 | 3,000 to 24,000 | C, P | nowhere |
| 33 | Format an Asana brief into the Locus layout | AH/boardauto.js:475 | Haiku 5.5, falls back to Sonnet 5.5 | 8,000 | C (hourly), W | summed in the run result |
| 34 | Fill a production card | AH/prodwork.js:582 | Sonnet 5.5 low | 6,000 | P | nowhere |
| 35 | Tag every ad creative | AH/creative.js:96 | Haiku 4.5 | 400 | C (hourly, up to 150) | `ad_tag.cost` |
| 36 | Tag every library photo | AH/assets.js:195 | Haiku 4.5 | 400 | C (hourly, backlog last) | `p_asset.cost` |
| 37 | Tag social posts | AH/social.js:509 | Haiku 5.5 | 3,000 | C, P | nowhere |
| 38 | Rephrase a social caption | AH/socialpost.js:651 | Haiku 5.5 | 1,200 | P | nowhere (client: flat $0.01) |
| 39 | Leak finder: judge search terms | AH/leaks.js:140 | Sonnet 5.5 low | 8,000 | P, C | settings `aiSpend:leaks:*` |
| 40 | Leak finder: cross check, lesson judge | AH/leakctx.js:97, 235 | Sonnet 5.5 medium | 3,000, 8,000 | P | same |
| 41 | Meeting notes from a recording | AH/meetings.js:181 | Sonnet 5.5 medium | 12,000 | W, C (hourly) | computed with the wrong price (see 2.3) |
| 42 | Call screens (live notes) | AH/callscreen.js:87 | Haiku 5.5, Sonnet 5.5 | 1,500 | P | nowhere |
| 43 | Quick add a task, sort tasks by area | AH/actions.js:219 | Haiku 5.5 | 400 to 1,000 | P, S | nowhere |
| 44 | Judge a blocker | AH/blocks.js:111 | Haiku 5.5 | 60 | P, S | nowhere |
| 45 | "Was it a bad day on Meta" web chatter | AH/market.js:141 | Haiku 4.5 + 3 web searches | 1,500 | C (inside the brief), P | in its own result row |
| 46 | "Check now" web look | AH/checknow.js:265 | Haiku 4.5 + 3 web searches | 1,500 | P, the assistant | in the result, cached 10 minutes |
| 47 | Contract edit and amend | AH/contract.js:112, 138 | Haiku 4.5 | 8,000, 6,000 | P | in the result |
| 48 | Automation step: AI check of a card's words | AH/automations.js:717 | Haiku 4.5 | 700 | C, events | table `p_creative_check` + settings `aiSpend:auto:*` |
| 49 | Automation step: draft a report | AH/automations.js:742 | row 14 | | C | a fixed guess per report, not real tokens |

Not in the table: the customer AI door (`connectai.js`) makes no model call at all. The customer's own Claude or ChatGPT does the thinking and pays for it. The ledger worker has one Haiku 4.5 call of its own (`ledger/worker/src/worker.js:607`); it is a different app.

### 1.3 Who starts the spend

From the table, VERIFIED by reading each caller:

- 14 rows can run with nobody asking (a timer or a webhook): 4, 5, 6, 7, 11, 13, 14, 31, 32, 33, 35, 36, 37, 41, plus 45 inside the brief.
- The three timers are in `AH/wrangler.toml:17`: 03:30 nightly, every hour, every 5 minutes. The morning AI read hangs off both the 5 minute and the hourly timer (`AH/worker.js:8104`, `8228`).
- Slack starts rows 1, 2, 3, 28 to 30, 43, 44. The gate (row 2) fires on every reply in an open thread when a third person is in the thread, before anyone knows whether it was for the assistant.

### 1.4 Where cost is written down

There are at least 12 separate places, in 4 different shapes. VERIFIED.

1. Table `strat_run` (assistant, lookups). Columns for in, cache read, cache write, out, dollars, steps, time, error. A `kind` column is added by an `ALTER TABLE` the first time a lookup is logged (`AH/lookups.js:747`).
2. Table `idea_run.cost`.
3. Tables `p_studio_ad.cost` and `p_studio_vid.cost`.
4. Tables `ad_tag.cost` and `p_asset.cost`.
5. Table `p_creative_check` (`ai_in`, `ai_out`, `ai_usd`).
6. A per brand row for the morning read (`AH/buyerai.js:498`).
7. Settings keys `aiSpend:buyer:<month>` and `aiSpend:buyer:day:<date>`.
8. Settings keys `aiSpend:leaks:<month>`.
9. Settings keys `aiSpend:auto:<month>` and `aiSpend:auto:day:<date>`.
10. Settings keys `clientAsk:<date>:<email>` and `clientStudio:<date>:<email>` (client logins).
11. A daily image count for the assistant (`AH/stratmake.js:252`).
12. Dollars that are computed and handed back in a JSON answer and then dropped (contract, check now, market chatter, meetings).

The one screen that adds cost up, `aiCosts` in `AH/agency.js:148`, reads only items 1 to 4 and 10. So the morning read, the leak finder, the automations and everything marked "nowhere" above are missing from the only total the owner sees.

19 of the 49 rows count no dollars at all (2, 6, 7, 13 to 20, 32, 34, 37, 38, 42, 43, 44, and 31, which keeps tokens but no dollars).

### 1.5 The price tables

Prices are typed in by hand in 16 files. VERIFIED by search: ENG:533, `lookups.js:37`, `buyerai.js:35`, `leakctx.js:28`, `stratmake.js:49`, `ideas.js:89-95`, `automations.js:68`, `market.js:29`, `research.js:424`, and inline sums in `meetings.js:191`, `stratdata.js:261`, `checknow.js:275`, `contract.js:123/128/149`, `creative.js:102`, `assets.js:211`, `boardauto.js:511`.

The numbers the code uses, dollars per million tokens in and out: Haiku 5.5 $0.10 and $0.50. Haiku 4.5 $1 and $5. Sonnet 5.5 $2 and $10. Opus 5.5 $4 and $20. Opus 5 $5 and $25. Round 14 checked these against a price table dated 2026-11-03. I did not check them again.

### 1.6 Caching

- The assistant: a one hour cache on the fixed first part of the prompt, a 5 minute cache on the brand part, and a rolling cache between tool rounds (ENG:839, ENG:1164, ENG:1175; `strategist.js:1925`). FROM ROUND 13: 85.5% of input tokens were read from cache, and cache writes were still 68% of the bill.
- The lookup router caches its fixed rules (`lookups.js:616`).
- `worker.js:1139` and `research.js:147` mark the system prompt for a 5 minute cache. The brief and report prompts are 2,850 to 3,989 characters (VERIFIED, counted), which is about 1,000 to 1,600 tokens. That may be under the model's smallest cacheable size, in which case nothing is cached. NOT VERIFIED.
- Only 8 files in AH mention a cache marker at all. Most of the small calls send every token at full price each time. For most of them the prompt is small and this is fine.
- One real result cache exists: the screen read keeps its answer for an hour per exact set of numbers (`worker.js:1171-1173`). Check now keeps 10 minutes. Market chatter is asked once per date.

### 1.7 Limits

Every limit in the code today, VERIFIED:

| Limit | Value | Scope | Where |
|---|---|---|---|
| Assistant questions | 150 a day, a count, not dollars | the whole workspace | ENG:60, 1414, 1538 |
| Assistant rounds per answer | 12 (Opus), 16 (high effort), 8 (Sonnet) | per answer | strattools.js:295 |
| Web search and fetch | 15 each | per answer | strattools.js |
| Images in an answer | 4 per answer, 60 a day | the whole workspace | stratmake.js:46 |
| Morning AI read | $5 a day, assumes $0.60 a brand before it runs | all brands together | buyerai.js:36, 38 |
| Automations AI | $2 a day (a setting can change it) | all brands together | automations.js:69 |
| Client login, assistant and reads | $2 a day | per client email | brandguard.js:129 |
| Client login, Studio | $3 a day | per client email | brandguard.js:127-130 |
| Customer AI door | per key limits | per key | connectai.js |

There is no limit per customer, per brand or per month anywhere, because there is no customer in the data: `automations.js:65` says `const ORG = 'default'`, and no other AI file has an org at all. Briefs, reports, research, voice, the Asana mirror, tagging, the memory pass and meetings have no dollar limit of any kind. Their only brake is the hourly request budget (`subCanAfford`), which counts network calls, not money.

### 1.8 What the money is, as far as anyone measured

- Assistant: 328 answers, $107.04 logged, Oct 9 to Nov 24. Last 30 days $42.09 logged, about $48 real. FROM ROUND 13.
- All AI the owner's screen can see, October: $271.85 across 9 brands plus $24.72 not tied to a brand. Studio $213.52 (79%), assistant $51.06, ideas $3.96, tagging $2.96, client questions $0.36. November 1 to 25: $36.95 plus $6.63; Studio fell to $9.36. FROM ROUND 14.
- Not in those totals, and never summed by anyone: the morning AI read, the daily briefs, the reports, the Asana mirror, the memory pass, the leak finder, meetings, research and voice runs.
- The morning AI read: round 14 counted 297 reads stored in 30 days (NOT VERIFIED there). The code assumes $0.60 a read and stops at $5 a day. So it is somewhere between a few dollars and $150 a month. If the real cost per read is near half the assumed one, it is about $90 a month, which would make it bigger than the assistant. ESTIMATE.
- Daily briefs: one Opus 5 call per brand per day, about 10 brands. At $5 in and $25 out with a few thousand tokens each way, about 5 to 15 cents each, so about $15 to $45 a month. ESTIMATE.

---

## 2. What is wrong, and what it costs

### 2.1 There is no one way to call AI (clarity, safety, money) HIGH

23 files, about 30 call sites, 3 helpers with the same name, 16 price tables, 12 cost stores. A person or an AI auditing "what does AI cost us and who can spend it" has to open 23 files. That is what I had to do. Anything new copies the nearest pattern, so `automations.js`, written this week, added one more price table, one more settings counter and one more Haiku 4.5 call.

### 2.2 Forty percent of AI calls leave no trace (money, clarity) HIGH

19 of 49 rows count no dollars. That includes the two that run for every brand every day on the most expensive model in the app (the daily brief on Opus 5, row 13) and the Asana mirror passes on Opus 5 with up to 24,000 output tokens (rows 31, 32). `worker.js:1141-1162` reads the answer text and throws the token counts away. The owner's cost page cannot show them. A product sold to others cannot bill, cap or even explain a cost it never wrote down.

### 2.3 The cost numbers that are kept disagree with each other (money) MEDIUM

VERIFIED, each by reading the line:

- Sonnet 5.5 cache reads are $0.10 in ENG:533 (fixed today, its own comment says so) and $0.20 in `buyerai.js:35`, `stratmake.js:49`, `leakctx.js:28` and `ideas.js:90`.
- `meetings.js:191` prices Sonnet 5.5 at $3 in and $15 out. Every other file says $2 and $10. Meeting cost is over-stated by half.
- `research.js:184` adds cache reads and cache writes into plain input and prices all of it at $5. Over-stated.
- `checknow.js:275` prices cache reads the same as fresh input.
- `stratdata.js:261` ignores cache tokens.
- The one hour cache write fix (2 times input) exists only in ENG. `buyerai.js:70`, `leakctx.js:29` and `stratmake.js:337` still use 1.25 times. They do not use a one hour cache today, so this is a trap for later, not a wrong number now.
- `automations.js:754` charges a report a fixed guess, not its tokens. `PW/studio.js` charges an image a flat guess. Client logins are charged a flat $0.01 to $0.05 a call whatever the call really cost (`brandguard.js:257-556`).

### 2.4 Dollar counters live in a key and value table and can lose counts (money, safety) MEDIUM

`aiSpend:buyer`, `aiSpend:leaks`, `aiSpend:auto` and the client caps are read, added to in code, then written back (`automations.js:686-693`, `buyerai.js:72-80`). Two runs at once both read the old number and one add is lost. The cap check reads the same number, so a cap can be passed. Failures to write are swallowed (`.catch(() => {})`), so a counter that stops counting is silent. The `strat_run` insert also swallows its error (`lookups.js:758` logs to the console only).

### 2.5 No limit belongs to a customer (money, safety) HIGH for a product that is sold

All limits in 1.7 are one number for the whole workspace or per client email. With two customers on the old engine, one customer's morning reads would use up the other's $5. The 150 questions a day would be shared. The 60 images a day would be shared. Nothing can answer "how much AI did this customer use this month".

### 2.6 The biggest model is the default almost everywhere (money, speed) HIGH

- Every one of 328 logged assistant answers ran Opus 5.5 at medium effort. FROM ROUND 13. The engine has a keyword model picker (ENG:804) and the assistant switches it off.
- Opus 5, an older model that costs 25% more than Opus 5.5 in the code's own table, is still the default in `worker.js:1133`, `research.js:24` and `asana-brand.js:33`. That is rows 13 to 15, 17, 19 to 24, 31, 32: 12 rows.
- Haiku 4.5, ten times the price of Haiku 5.5 in the code's own table, is still used in 10 call sites across 8 files (`assets.js:28`, `automations.js:67`, `checknow.js:29`, `contract.js:115` and `141`, `creative.js:22`, `market.js:28`, `worker.js:7955` and `8493`, `stratmake.js:49`). Round 14 counted nine; the automations file added the tenth.
- A median assistant answer takes 28 seconds (FROM ROUND 13). A lookup through the free lane is a database read. So the model choice is also the speed problem.

### 2.7 Work that code could do is done by a model (money, speed)

This is the list the owner asked for. "Free" means a fixed query and a sentence written by code.

| Today | Could be code | Why |
|---|---|---|
| Lookups in the assistant (38% of questions, one third of its bill) | Yes, and the code exists: 25 fixed lookups in `lookups.js` | It is switched OFF. Setting `freeLookups` must be set (`lookups.js:12-14`) |
| The thread gate (row 2) | Mostly | "Only the asker and the bot are in the thread" is already a code rule; add "the reply tags someone else" and "the bot spoke last" before paying for a model |
| Morning AI read for every brand (row 11) | Partly | The rule rows are already computed by code. Run the model only for a brand someone opens, or only when the rule rows changed since yesterday |
| Daily brief story (row 13) | Partly | The client daily update is already written with no AI (`AH/clientpost.js`, round 14). The internal brief could use the same fixed lines and keep one optional AI sentence |
| Report story (row 14) | Partly | Same: numbers are stored rows; only the summary needs a model, and it can be optional |
| Day check verdict (row 15) | Mostly | It compares yesterday with a baseline and names the cause from a short list. That is a rule table |
| Scenario words to numbers (row 18) | Yes | A form with four boxes replaces it |
| Sort tasks by area (row 43), judge a blocker (row 44) | Mostly | A keyword table first, the small model only when unsure. Already the smallest model, so the saving is small |
| Tag an ad creative twice | Yes | Tags are stored per asset key; make sure the same file is never sent again. NOT VERIFIED how often it is re-sent today |
| Screen read (row 16) | Keep | Already cached per exact facts; a good pattern |
| Judgement questions, research, writing, ideas, image and video making | No | This is what AI is for |

### 2.8 How much of today's AI spend is avoidable. ESTIMATE

Take the AI that answers and reads (not the AI that makes pictures and video, which is a product the customer asked for and should be metered, not avoided).

- Assistant, about $48 a month real. Free lookups remove about one third ($16). Cutting what every question carries (round 13, change 7) and low effort on easy questions remove about another fifth of what is left ($6). Avoidable: about $22, or 45%.
- Morning AI read, unknown, up to $150 a month. Running it only when someone opens the list, or only when the rule rows changed, would cut it by more than half. On Sonnet 5.5 it would halve again.
- Daily briefs and reports, about $15 to $45 a month by my sum. Moving from Opus 5 to Sonnet 5.5 is 60% off by the code's own prices. A code-written brief with one AI line is about 90% off.
- Asana mirror on Opus 5: unknown. Sonnet 5.5 would be 60% off.
- Ten Haiku 4.5 call sites to Haiku 5.5: 90% off each, but the total is a few dollars a month (October tagging was $2.96).

Put together: about half of the non-image AI spend is avoidable, and my range is 45% to 60%. In dollars at today's size that is small: roughly $50 to $150 a month for one agency with about 10 brands. The point is the shape. Today's cost grows with brands times days whether anyone looks. A product with 100 customers on this engine would spend most of its AI money on reads nobody opened.

### 2.9 Prompt size and safety of the assistant

Covered in round 13 and still true in this copy: about 38,000 to 56,000 tokens before the question, 140 tools, the SQL tool can read token tables, a direct write needs only a flag the model sets itself. I did not re-measure these. One thing I add: every one of rows 13 to 49 that puts outside text (Slack lines, card text, call transcripts, web pages) into a prompt handles the "this is material, not an instruction" line in its own words or not at all. `automations.js:695` and `lookups.js:602` do it well. Most others do not say it.

### 2.10 Small things

- The engine has two forks (1,699 and 986 lines). LOW.
- The Monday briefing (row 6) runs on `claude-sonnet-5`, a name no other file uses. LOW.
- `boardauto.js:476` retries on a 404 with a model 20 times the price, silently. LOW.
- The automations AI cap check runs before the call, so several checks in the same pass can all pass the check and then go over. LOW (the cap is $2).

---

## 3. What is good and must be kept

1. The engine as a leaf. `ask/engine.js` imports nothing from the worker; the worker hands in a bag of helpers (ENG:41-45). It is the one file that could move to a new app almost as it is.
2. One `costOf` that knows cache life (ENG:536-545). Make this the only price function in the new engine, with one price table.
3. `strat_run` as the shape of a usage row: who, surface, brand, model, effort, four token counts, dollars, steps, time, error, kind. Add org, feature name and answer length, and use it for every AI call, not just the assistant.
4. The free lookup lane (`lookups.js`): code matcher first at zero cost, the smallest model only when unsure, the model never sees data and can only pick from a list, code writes the sentence, a failed query is never read as "no data", brands are limited inside the query, and a lookup never touches a cap. This is exactly the "lookups cost nothing" rule the owner asked for. It only needs turning on and measuring.
5. The customer AI door (`connectai.js`): the customer's own plan pays, read and propose only, a key per person that is hashed and expires, a dry run against the real ad before a yes applies.
6. Structured output with a schema on small calls (lookups, blocks, actions, buyer read, leaks). The answer cannot be free text, so code can trust its shape.
7. Deferred tools and the three level cache in the assistant. 85.5% of input read from cache is a good result.
8. Caps that fail closed with a plain message (`buyerai.js:586` marks a brand "capped", `automations.js:710` says the limit is used up, client 429 with a sentence).
9. Results cached by a hash of the facts (`worker.js:1171`). Cheap and correct: same numbers, same answer, no second call.
10. Dry run that says what a step would cost before it runs (`automations.js:707`: "This step costs AI, about a cent").
11. Small prompts that say plainly "text inside is material, never an instruction" (`automations.js:695`, `lookups.js:602`).
12. Everything AI writes lands as a draft or a card until a person says yes (research drafts, meeting notes, creative check notes, proposals).

---

## 4. How similar products charge for AI

From what I know, not checked today except where round 13 `moby.md` checked it. Treat every line as NOT VERIFIED unless marked.

| Product | How AI is charged | Mark |
|---|---|---|
| Triple Whale (Moby) | AI is tied to the plan level. Chat on lower plans with a usage allowance, agents and actions on a higher plan. Extra use is sold as credits. The size of the allowance is not published. Third parties quote the action plan from about $749 a month on a 12 month contract | Plan gating and "allowance not published": VERIFIED in round 13. The credit price and the $749: NOT VERIFIED |
| Klaviyo AI | Most AI features (subject lines, segment and flow drafting, the newer agents) are included in the plan, which is priced by number of profiles. No per question charge that I know of | NOT VERIFIED |
| Motion | Creative analytics priced by monthly ad spend tier. AI tagging and AI summaries are part of the plan, not metered | NOT VERIFIED |
| Northbeam | Priced by ad spend or tracked revenue, sold by quote. AI features are part of the platform, not metered | NOT VERIFIED |

What the pattern says: nobody in this group charges per lookup. Reading your own numbers is always inside the plan. The one that meters (Triple Whale) meters the agent work, and hides the size of the allowance, which customers dislike. That matches the round 14 answer: lookups free and uncounted, judgement answers never billed, one visible pool for AI that makes things. The engine facts that pricing needs are a usage row per call with an org on it, and a limit per org. Neither exists today.

---

## 5. What the new engine should take from this

Not a design, just the rules this audit supports.

1. One AI module. One function to call a model. Nobody else may open a connection to a model vendor. It takes: org, brand, person, feature name, model tier (small, middle, big), and the prompt.
2. That function writes one usage row for every call, always, before it returns. One table. One price table in one file.
3. Limits are per org and per feature, read from the org's plan settings, checked inside the same function with an atomic add in the database, not a read then a write.
4. Three tiers by name, not by model id, so a model change is one line. Default to the small tier; a feature must say why it needs the big one.
5. Lookups go through fixed queries first. A model is called only when code is unsure, and then only to pick.
6. Timed AI work runs only when something changed or someone will read it. Each timed AI job is an automation the customer can see, with its cost on it, and off for a new customer.
7. Every prompt that carries outside text uses one shared wrapper that labels it as material.

---

## 6. What I could not check

- Real dollars. I saw no vendor invoice. Every dollar here is the app's own price table times logged tokens, or my estimate.
- Anything live. I did not call the live workers. I do not know whether `freeLookups`, `connectAi`, `buyerAI` or `marketChatter` are on today. Round 14 says the AI read switch was on.
- The cost of the morning AI read, the daily briefs, the reports, the Asana mirror, the memory pass, the leak finder and meetings. The counters for three of them sit in the `settings` table, which earlier rounds treated as off limits; the rest are not counted anywhere.
- Whether the brief and report system prompts are long enough to be cached.
- The model prices themselves. I used the numbers typed in the code and round 14's check of them.
- How often the same creative is sent to the tagger twice.
- Token sizes of the prompts in rows 11 to 49. I counted characters for six system prompts only (`worker.js`: 910 to 3,989 characters). The data part of each prompt changes per brand and I did not run them.
- The competitor pricing in section 4, beyond what `round13/moby.md` verified.
- The old front end's own AI calls (`profit/studio.js`, `profit/calls.js` mention a model vendor). I did not read them; they call the workers above.
- Line numbers in ENG differ from round 13 (the file grew to 1,699 lines). I re-read only the lines I cite.
