# Locus audit: Email and SMS

Date: 2026-11-23. Read-only. No repo files changed, nothing sent, no writes called.

How to read the tags: **[code]** = read from the repo. **[live]** = seen in a live read-only call today (Locus MCP `klaviyo`, `locus_get`). **UNVERIFIED** = I could not check it (mostly: how the page looks in a browser, and what outside APIs offer today).

Paths are relative to the worktree root. `AH` = `account-health/worker/src`. `PF` = `profit`.

---

## 0. The short answer

- Locus has **one** Email page (`email`), one long scroll with about 12 cards. That is why it feels like "4 things". The data behind it is deeper than the menu shows.
- Under the hood Locus already reads about 40% of what Klaviyo's API offers and can write 10 kinds of change. Most of it is only reachable by the Strategist chat or by scrolling.
- The biggest gaps against a WelLTV-style app: no forms and popups, no per-segment growth, no deliverability by inbox, no A/B results, no flow builder view, no predictive numbers (CLV, churn, next order), no reviews, no coupons, no content calendar for email, no approval flow for an email before it sends, no SMS-only view, no Attentive or Postscript connection at all, no PostPilot.
- Three things look broken or misleading today (details in section 3):
  1. The all-brands email board exists in code but cannot be opened in Agency view.
  2. The four top tiles use Triple Whale's campaigns and flows split, which is empty for Lucky and Grunk and does not add up for Bonk.
  3. Ice & Gold (Attentive) shows $0 for 30 days.

---

## 1. Inventory

### 1a. The page and its cards (one brand picked)

Page id `email`. Renderer `email()` at `PF/v2.js:2914`. Menu spot: Money > Email (`PF/index.html:5300`). Title "Email and SMS". Tab label swaps to "Attentive" for an Attentive brand (`PF/index.html:5875`).

| # | Card | What it shows | Data source | Who | What you can DO |
|---|------|---------------|-------------|-----|-----------------|
| 1 | Tiles: Email and SMS revenue, Share of store revenue, Campaigns, Flows (`v2.js:2935-2939`) | Money and share of store, with a "healthy range 25 to 35%" note | Triple Whale via `/api/hub/email` (`PF/worker/src/hub.js:1046, 1298`) | team + client | nothing |
| 2 | Email and SMS revenue by day (`v2.js:2940`) | Stacked flows vs campaigns by day, compare period | Triple Whale | team + client | hover |
| 3 | Leaks strip (`mountLeaks('email')`, `v2.js:2942`) | Missing core flow, flow switched off that earned | `AH/leaks.js:383-414` | team + client | open the leak |
| 4 | Tiles: SMS share, Revenue per email, Placed order rate, List growth (`v2.js:2991-2997`) | Klaviyo's own numbers vs Klaviyo average | Klaviyo `daily` (`AH/klaviyo.js:389`) | team + client | nothing |
| 5 | Engagement and deliverability (`v2.js:3001`) | Open, click, placed order, unsub, spam, bounce. Line per rate, average as a dashed line, "Fix / Check" flags | Klaviyo `daily` | team + client | nothing |
| 6 | List growth (`v2.js:3005`) | Joined vs left by day or week | Klaviyo `daily` | team + client | hover |
| 7 | Email vs SMS (`v2.js:3006`) | Split bar + table: revenue, orders, sends per channel | Klaviyo `daily` | team + client | nothing |
| 8 | Flows (`v2.js:3018`) | Every flow: status, 90-day revenue, sparkline, recipients, placed order, per recipient. Expand a flow to see each message | Klaviyo `flows_report` + `flow` (`klaviyo.js:275, 305`) | team + client | **change status live / manual / draft**; open a message preview |
| 9 | Drafts and scheduled (`v2.js:3048`) | Campaigns not sent yet | Klaviyo `campaigns.upcoming` (`klaviyo.js:250`) | team + client | **Schedule, Unschedule, Cancel, Duplicate, New draft campaign**, Open in Klaviyo |
| 10 | Campaigns sent (`v2.js:3051`) | Last 60 sent, email and SMS. Sortable columns, column picker, "money after send" curve | Klaviyo `campaigns` (`klaviyo.js:228`) | team + client | **Duplicate**; click to preview |
| 11 | Subject lines and send times (`v2.js:2496`) | Best day, best time, what subjects do (question, number, emoji, short, name, discount), best opened, most money per recipient | Computed in the browser from card 10's rows | team + client | click a subject to preview |
| 12 | What Klaviyo is running (`v2.js:3058`) | Counts of flows, lists, segments. Top 4 lists and top 5 segments with profile counts | Klaviyo `overview` (`klaviyo.js:338`) | team + client | nothing |

### 1b. Modals and sheets

| Item | What it is | Source | Do |
|------|-----------|--------|----|
| Message preview sheet (`klPreview`, `v2.js:2656-2693`) | The real email (rendered template HTML) or the SMS in a phone bubble, with its results beside it | `GET /api/klaviyo?what=message` (`klaviyo.js:159`), kept 30 days | Open in Klaviyo |
| Write modal (`klWrite`, `v2.js:2816-2835`) | "Checking Klaviyo", then exact before and after, then Done | `POST /api/klaviyo/write` (`AH/klaviyowrite.js:459`) | confirm or cancel |
| New draft form (`v2.js:2837-2875`) | Name, audiences, exclude, subject, preview, sender, template | `audiences` + `templates` reads | create a draft |
| Flow status menu (`v2.js:3063`) | Live / Manual / Draft | `flow_status` op | change |
| "Read only" lock note (`v2.js:2987`) | Shown when the key lacks a write scope | `klaviyoCan` (`klaviyowrite.js:57`) | go to Integrations |
| Not connected / did not answer cards (`v2.js:2975-2976`) | Empty and error states | - | Open Integrations, Try again |

### 1c. Attentive version of the page

`attentiveCards` (`v2.js:2949-2965`). One card: "Attentive, as Triple Whale sees it". Revenue and orders credited to Attentive links, a line chart, and a "not connected" note. Source: `tw_ad_attr` rows where platform is like "attentive" (`klaviyo.js:441-450`). Nothing can be done there. Writes are refused (`klaviyowrite.js:51`).

### 1d. All-brands version (Agency view)

`email()` with no brand (`v2.js:2924-2931`) + `emailBoard` (`v2.js:2878-2911`):
- 4 tiles (total email revenue, campaigns, flows, brands with email revenue).
- "Each brand" table (Triple Whale).
- "Klaviyo across every brand" board: 16 columns per brand (revenue, flows, campaigns, SMS share, per recipient, placed order, open, click, unsub, spam, bounce, list growth, live flows, missing core flows, needs a look).

**This view cannot be reached today. See problem P1.**

### 1e. Email outside the Email page

| Where | What | Ref |
|-------|------|-----|
| Leaks (Today > Leaks) | Email area: missing core flows, a flow switched off | `AH/leaks.js:26, 383-414` |
| Calendar | Klaviyo sends (scheduled and sent) as pills; "email" step of the countdown ticks itself; planned sends from the BF email board via `POST /api/calendar/plan` | `AH/calendar.js:150, 167-184, 219` |
| Ads > All (channels) | Email row with campaigns and flows | `PF/index.html:7063`, `hub.js:1102` |
| Dashboards | "Email and SMS" block type | `PF/index.html:7554` |
| Customers | Order sources grouped "email" (Klaviyo, Attentive, Postscript, SMS by name match) | `PF/worker/src/worker.js:1422` |
| Brand settings > Integrations | One "Email and SMS" item: Klaviyo or Attentive, paste the key | `AH/integrations.js:285-296` |
| Client connect link | Client invites us to Klaviyo; we make the key | `AH/connect.js:53-61` |
| Platform status (smoke check) | Reads overview + campaigns per brand each morning | `AH/smoke.js:93-94` |
| Strategist chat | `klaviyo_read` tool + 9 Apply cards | `AH/klaviyowrite.js:483-539` |
| Claude Code MCP | `klaviyo` tool: overview, daily, flow, templates, audiences, attentive | `AH/mcp.js:315` |
| Change Log | Every Klaviyo write, category `email` | `klaviyowrite.js:153-160` |
| Tasks | Task area "email" | `AH/actions.js:81` |

### 1f. Write actions that exist today

All in `AH/klaviyowrite.js` `OPS` (lines 165-403). All preview first, re-read before writing, log to the Change Log.

| Op | From the Email page | From the Strategist | Undo |
|----|--------------------|--------------------|------|
| flow_status (live / manual / draft) | yes | yes | no (flip back by hand) |
| campaign_draft (email only) | yes | yes | no |
| campaign_schedule (15+ min ahead, never "now") | yes | yes (card only) | unschedule |
| campaign_unschedule / campaign_cancel | yes | yes | - |
| campaign_duplicate | yes | yes | no |
| campaign_update (name, subject, preview, sender, audiences of a draft) | **no button** | yes | yes |
| list_create | **no button** | yes | yes (if still empty) |
| segment_create (raw Klaviyo JSON) | **no button** | yes | yes |
| audience_rename | **no button** | yes | yes |

[live] Lucky's key has all write scopes: `flows: true, campaigns: true, templates: true` (`/api/klaviyo?what=can`).

### 1g. What is connected today [live]

| Brand | Tool | Direct key | Notes |
|-------|------|-----------|-------|
| Lucky Golf | Klaviyo | yes (verified 10-07) | 20 lists, 30 segments, 8 live flows of 31. No abandoned cart, checkout, browse or post purchase flow live by name. 37,015 SMS subscribers. |
| Grunk Dolfer | Klaviyo | yes | 15 live flows of 47 |
| Dartee Golf | Klaviyo | yes | $11,998 email in 30 days, 23% of store |
| Bonk Golf | Klaviyo | yes | $3,460, 7% of store |
| Party Patch | Klaviyo | yes (per code notes) | $7,059, 48% of store |
| Yak Sports | Klaviyo | yes (verified 10-27) | 3 live flows of 5, list 6,505 |
| VetriPaws | Klaviyo | yes, account name "VitaPharma Inc." | 1 live flow, 6 people on the popup list |
| Ice & Gold | Attentive | none possible | $0 and 0 orders in 30 days through Triple Whale |
| Dental Fresh, Veterinary Formula | Klaviyo assumed | not connected (integrations says "off" for at least one new brand) | VF shows $108 email in TW |
| SpeedIn, The Golf Sock | - | no | no revenue |

---

## 2. Per view

### Agency view (all brands, team)
- **Email is not in the menu.** `email` is missing from `VIEW_BOTH` (`PF/index.html:5415`), so `tabScope('email')` is `client`, and `tabInView` hides it (`index.html:5418-5425`). [code]
- Opening `?open=email` in Agency view switches you to the last client (`index.html:5817-5821`). [code]
- So the 16-column all-brands board and the "Each brand" table are dead for the team. UNVERIFIED in a browser, but the code path is clear.
- What Agency view does get about email: Leaks rows, the Calendar pills, the email row in Ads > All, dashboard blocks, Platform status.

### One brand picked (team)
- Money > Email. Everything in 1a. All write buttons, if the key has the scopes.
- "Show tabs for" role filter: Email shows for buyer and strategist (`index.html:3784`). `TAB_WHO.email = 'everyone'` (`index.html:3774`).

### Client login
- Same page, same cards, same write buttons. `GET /api/klaviyo`, `POST /api/klaviyo/write` and `GET /api/hub/email` are on the client allowlist with no field limits (`AH/brandguard.js:335-337`). [code]
- That means a client can flip a flow off, schedule or cancel a campaign from Locus. This matches the 2026-10-10 "brand edition" rule, but nobody approves it first. Worth a deliberate yes or no from Cole.
- The client Strategist does not get the Klaviyo Apply cards (client mode has no actions). [code, from account-health/CLAUDE.md]

### Shown in the wrong view
- The all-brands board lives only in the view that cannot open it.
- The page mixes "report for the client" (revenue, share, growth) with "operator tools" (status menus, schedule, cancel, read-only lock notes, key scope instructions). A client sees text like "create a private key with Flows: Full access". [code `v2.js:2987`]
- The footer and labels talk about "Triple Whale carries Klaviyo's attribution" and "read with the brand's own key". That is internal plumbing on a client page.

---

## 3. Problems

### Bugs and data problems

**P1. All-brands email board is unreachable.** [code] See section 2. Fix: add `email` to `VIEW_BOTH`. Size S.

**P2. The top tiles use a split that is often empty.** [live] `/api/hub/email?act=all&days=30`:
- Lucky: email $16,379, campaigns `null`, flows `null`.
- Grunk: email $9,394, campaigns `null`, flows `null`.
- Bonk: email $3,460, campaigns $125 + flows $254 (only one day has a split).
- Party Patch: email $7,059, campaigns $3,497 + flows $449.
So the Campaigns and Flows tiles, the "flows are the base, campaigns the spikes" chart and "X% of email" lines are blank or wrong for most brands. The Triple Whale metrics `totalKlaviyoPlacedOrderTotalPriceCampaigns/Flows` are not reliable. Klaviyo's own `daily` read already has `rev_flow` and `rev_campaign` per day (`klaviyo.js:413`). Use that for the split. Size S to M.

**P3. Two sources of "email revenue" on one page.** [code] Card 1 and 2 are Triple Whale. Cards 4 to 12 are Klaviyo's own attribution. They will not match and the page never puts the two numbers side by side. The repo rule is "attribution is Triple Whale always". The page footer explains it, but in small print. Pick one headline, show the other as a second opinion in one line.

**P4. Ice & Gold shows nothing.** [live] `what=attentive` returns 0 revenue, 0 orders for Oct 25 to Nov 23. CORRECTED BY THE VERIFIER: the most likely cause is in our own code, not in the tagging. [code] `tw_ad_attr` only ever stores touchpoints that carry an ad id (`AH/worker.js:1704`: `.filter(t => t && t.adId)`, comment "organic, direct, or a non-paid touch" is skipped). A text message click has no ad id, so an Attentive order can never land in the table that `attentiveView` reads (`klaviyo.js:444-446`). The same query sits in Integrations (`AH/integrations.js:147`), so that card will also always say "No orders credited". The fix is to read `tw_orders.source` instead (the order's last platform click is kept there as text, `AH/worker.js:1700`), which is what the War Room already does (`PF/worker/src/season.js:496`). UNVERIFIED: whether Triple Whale ever gives an Attentive touchpoint an ad id (I did not see a raw payload). The page then says "No orders credited" which reads as "email makes no money" for a brand that sends a lot.

**P5. Segment counts are mostly blank.** [live] Lucky: 4 of 8 "biggest segments" have `profiles: null`. Code only counts the first 4 segments (`klaviyo.js:343`) because each count costs one call a second. So "biggest segments" is really "first four starred". The card title is wrong.

**P6. Stale data with no clear sign.** [live] Lucky, Yak and VetriPaws overviews came back `stale: true` with `cached_at` 12:21 today. The page shows "as of" only from the daily read (`v2.js:3056`), not per card.

**P7. Core flow detection is by name.** [code] `CORE` regex on flow names (`v2.js:2882, 3013`). Lucky's flows are named "3-PGA Welcome", "YDM - Winback Flow". A flow called "Cart Recovery v2" or "AC1" is missed, and a flow called "Welcome" that is really a giveaway counts. `trigger_type` is already read (`klaviyo.js:224`) but not used for this. Leaks has its own logic (`leaks.js:383+`): it is not trigger type either, it is the weekly AI check's judgement of the flow list (`flowsMissing(J.flows, flows)`), and it says "thin" until that check has run. So there are three detectors (board regex per flow kind, Flows card single regex for the "core" pill, Leaks AI read) and they can give three answers.

**P8. "Healthy range 25 to 35%" is hard-coded for every brand.** [code `v2.js:2937`] Party Patch is at 48% [live]. Is that good or does it mean ads are weak? The tile says "In the healthy range". No per-brand goal for email exists (the Goals screen has no email line).

**P9. Klaviyo benchmarks are one fixed set.** [code `v2.js:2490`] Open 38%, click 1.2%, and so on, for all brands and for flows and campaigns alike. Flow emails open far higher than campaigns. `leaks.js:65` holds a second, per-flow benchmark table. Two benchmark sets.

**P10. Only 60 sent campaigns, 90 days, 25 upcoming.** [code `klaviyo.js:249-250`] No date picker on the Klaviyo half. The page's range picker only moves the Triple Whale half and the `daily` slice. Flow and campaign tables always say "90 days". Confusing next to a 7-day picker.

**P11. `verifyKey` company name bug.** [code `klaviyo.js:61`] Operator precedence: `a || b === false ? x : y`. Works by luck. Low risk. Size S.

**P12. SMS campaign drafts cannot be made.** [code] `campaign_draft` hard-codes `channel: 'email'` (`klaviyowrite.js:228`). Fine for now, but the page is called "Email and SMS".

**P13. No undo on the risky writes.** [code] flow_status, schedule, cancel, draft and duplicate use `logChange` (no undo record). Only list, segment, rename and draft edits use `recordWrite` with undo (`klaviyowrite.js:317+`). "Cancel" is permanent in Klaviyo.

### Labels and wording

**L1. The tab is called "Email" (v4) or "Klaviyo" (old nav) but covers SMS too.** `index.html:5300` vs `5264`. Page title says "Email and SMS". Three names.

**L2. Breadcrumb is defined three times.** `['Email and SMS','Klaviyo']` (`3759`), `['Money','Email']` (`3767`), `['Ads','Email']` (`5286`), then `['Money','Email']` again (`5293`). The last wins, but it shows the churn.

**L3. It sits under "Money".** Help text says "what the store earns without ad spend" (`index.html:5316`). A person looking for "send an email" or "is the welcome flow on" will not look under Money. Email is a channel you operate, like Ads.

**L4. Purpose line exists but is weak.** `TAB_PURPOSE.email` (`index.html:3693`): "how much of the store's revenue email makes, campaigns against flows, the list, and what Klaviyo is running." It does not say you can schedule or switch things here.

**L5. Card names.** "What Klaviyo is running" (it is lists and segments). "Engagement and deliverability" (two jobs). "Drafts and scheduled" (this is the to-do list, it is card 9 of 12). "Money after send" (good idea, odd name).

**L6. Internal words on a client page.** "private key", "flows:write scope", "Triple Whale carries", "as of".

### Page too long: how to split

12 cards, one scroll, slow first read (20 seconds says the page itself, `v2.js:2968`). Split into sub tabs (a segmented control under the title, the v4 pattern):

1. **Overview** = cards 1, 2, 4, flags from 5, 7.
2. **Campaigns** = cards 9, 10, 11.
3. **Flows** = card 8 with the message rows.
4. **List** = cards 6, 12, plus forms (new).
5. **Deliverability** = card 5 in full.
6. (SMS as a filter chip on Campaigns and Flows, not its own tab, until a brand sends real SMS volume.)

### Duplicates

- Email money: Email page, Ads > All email row, Month, Dashboards block, Customers sources. Five places, two attribution sources.
- Missing core flows: Email board, Flows card pill, Leaks. Three detectors.
- Upcoming sends: "Drafts and scheduled" card and Calendar pills.
- Connection state: Integrations, the not-connected card, the read-only lock note, Platform status.

### Half built or dead

- All-brands board (P1).
- `campaign_update`, `list_create`, `segment_create`, `audience_rename`: built, tested offline, no buttons.
- `what=lists`, `what=segments`, `what=metrics`: full lists exist in the API (`klaviyo.js:213-222, 334`) but no screen shows them. Not cached either (`CACHED` set at line 138 leaves them out), so each call is live and slow.
- `POST /api/calendar/plan` "the BF email board pushes its plan here" (`calendar.js:167-169`). No email board in `profit/` calls it. The pusher is outside this repo's UI. UNVERIFIED who uses it.
- Attentive: a per-brand flag and a Triple Whale read. No connection.
- Postscript, PostPilot: no code. Only a name match in the order-source regex (`worker.js:1422`, `season.js:496`). PostPilot is not even in the regex.
- Every Klaviyo write is "NOT tested against the real API (mocks only)" per `account-health/CLAUDE.md` (2026-10-09 note). UNVERIFIED whether any has been used live since. The Change Log would say.

### Empty states

- Not connected: good (button to Integrations).
- Klaviyo did not answer: good (Try again, and says TW numbers are unaffected).
- Subject lines card hides itself under 8 campaigns with 100+ recipients (`v2.js:2498`). Yak and VetriPaws will never see it. No "not enough sends yet" note.
- Attentive with $0: reads as a real zero (P4).
- Brand with no Triple Whale email revenue (VetriPaws, Dental Fresh): four tiles of dashes above a working Klaviyo section.

---

## 4. Data we have or could have but do not show; work still done outside Locus

### 4a. Klaviyo API, feature by feature

Legend: Pull = we call the API. Store = kept in D1 past the cache. Show = on a screen. Act = can change it from Locus. API facts beyond what our code already calls are from my knowledge of the Klaviyo API, UNVERIFIED against today's docs (revision in use: 2025-07-15, `klaviyo.js:16`).

| Area | Klaviyo offers | Pull | Store | Show | Act |
|------|---------------|------|-------|------|-----|
| **Campaigns: list** | name, status, send time, audiences, send strategy, tracking options, tags | yes, last 60 sent + 25 upcoming, email + SMS | 6h cache only | yes | draft, schedule, unschedule, cancel, duplicate, edit draft (chat only) |
| Campaigns: results | recipients, delivered, opens, unique opens, clicks, unique clicks, click-to-open, conversions, value, RPR, AOV, unsub, spam, bounce (hard and soft split), failed | 10 stats | cache | 9 columns | - |
| Campaigns: recipient estimate | count before send | no | no | no | - |
| Campaigns: send options | smart send time, local time send, throttled (gradual) send, A/B test | static time only | no | no | static schedule only |
| Campaigns: SMS, push, WhatsApp | separate channels | SMS list + results | cache | yes | no SMS draft |
| **A/B tests** | variations per campaign message, results by variation; flow A/B splits | no | no | no | no |
| **Flows: list** | name, status, trigger type, archived, tags | yes | cache | yes | status live / manual / draft |
| Flows: structure | flow actions (email, SMS, delay, split, webhook), order, delays, per-action status | no | no | no | no (per-message on or off is not built) |
| Flows: per message results | all the same stats, by flow message | yes | cache | yes, on expand | - |
| Flows: create / edit | create a flow from a definition (newer API), update message content via template | no | no | no | no |
| Flows: series over time | flow-series-reports (by day, week) | no (we rebuild daily revenue from metric-aggregates) | no | sparkline | - |
| **Segments** | name, definition (the rules), starred, active, profile count, tags | names + first few counts | cache | 5 rows | create (raw JSON, chat only), rename |
| Segments: growth | segment-values / segment-series reports: members added, removed, net, over time | no | no | no | - |
| Segments: members | profile ids and emails in a segment | no | no | no | **sync to Meta audience: not built** |
| **Lists** | name, opt-in type, count | names + first few counts | cache | 4 rows | create (chat only), rename |
| Lists: growth | subscribed / unsubscribed events per list | account-wide only | cache | chart | - |
| Lists: subscribe / unsubscribe / suppress | bulk jobs | no | no | no | no |
| **Forms and popups** | forms, versions, status, A/B; form-values / form-series reports: views, submits, submit rate, by form and by day | **no** | no | no | no |
| **Deliverability** | bounce, spam, unsub events; reports can group by email domain (Gmail, Yahoo, Apple, Outlook) | account totals by day | cache | 6 rate lines | - |
| Deliverability: by inbox | open, click, bounce, spam per inbox provider | **no** | no | no | - |
| Deliverability: score, sending domain, DMARC, dedicated IP | UI only, no API (UNVERIFIED) | no | - | no | - |
| Suppressions | suppressed profiles and reason | no | no | no | no |
| **Revenue per recipient** | per campaign, flow, message | yes | cache | yes | - |
| **Placed order attribution** | by channel, flow, message, by event time; attribution window settings | yes (`daily`, 180 days) | cache | yes | - |
| Other conversion metrics | Started Checkout, Added to Cart, Viewed Product, Active on Site, custom metrics | metric list only | no | no | - |
| **SMS** | SMS campaigns, SMS in flows, consent, sending number, credits used | sends, clicks, revenue, subs gained and lost | cache | split card | no |
| **Reviews** (Klaviyo Reviews) | reviews, rating, status, product, verified | no | no | no | no |
| **Predictive analytics** | per profile: historic CLV, predicted CLV, total CLV, churn probability, expected next order date, average days between orders, predicted orders, average order value | **no** | no | no | - |
| **Profiles** | properties, consent, location, source, events timeline | no | no | no | no |
| **Events** | every event per profile | aggregates only | no | no | - |
| **Catalog** | items, variants, categories, back in stock subscriptions | no | no | no | no |
| **Coupons** | coupons, coupon codes (bulk create, status, how many used) | no | no | no | no |
| **Templates** | list, HTML, render, create, update, clone; universal content blocks | list + render for preview | 30 days per message | preview | attach an existing template to a draft |
| **Images** | image library | no | no | no | no |
| **Tags** | tags on campaigns, flows, lists, segments | no | no | no | no |
| **Benchmarks** | peer benchmarks in the UI. No API (UNVERIFIED) | hard-coded averages | - | yes | - |
| **Webhooks** | events pushed to us | no | - | - | - |
| **Account** | name, time zone, sender defaults, industry | yes | yes | sender default | - |
| **Meta / Google audience sync** | native integration in Klaviyo's UI. No API to switch it on (UNVERIFIED). Can be done ourselves: read segment members, push to a Meta custom audience | no | no | no | **not built** |

Count: of about 30 areas, we pull 12, show 10, act on 4.

### 4b. Things already pulled that never reach a screen

- Full list and segment lists with counts (`what=lists`, `what=segments`).
- Campaign audiences per campaign (`audiences` field, `klaviyo.js:268`): which list or segment each send went to. Not shown. This is the key to "which segment makes money".
- `delivered` per campaign and flow (delivery rate).
- `spam_rate`, `bounce_rate`, `unsubscribe_rate` per flow (`klaviyo.js:297-298`): only in a tooltip.
- `rev_flow` vs `rev_campaign` per day from Klaviyo (fixes P2).
- `by_message` 120-day revenue per message: used only for the 14-day curve.
- SMS subscriber gained and lost (`sms_gained`, `sms_lost`, `klaviyo.js:371`): pulled, not charted.
- Flow `updated` date and `trigger` type.
- Template list with editor type and updated date.
- `metrics_missing` per account.
- Email-sourced orders and new customers in `tw_orders` (first-order vs repeat from email).
- Post-purchase survey answers that say "email" (`AH/survey.js`).

### 4c. Attentive and Postscript

- **Attentive**: has a REST API (subscribers, custom events, ecommerce events, catalog, webhooks for sent, click, subscribe). Campaign and journey performance reporting by API is limited; most agencies use its exports or webhooks. UNVERIFIED. Locus has: nothing direct. Only Ice & Gold uses it, and Fela runs it herself.
- **Postscript**: REST API for subscribers, keywords, sending, events, webhooks. Campaign reporting by API is thin. UNVERIFIED. No client uses it today as far as the code shows. Locus has: nothing.
- **PostPilot** (direct mail, Lucky): no code. Memory note `lucky-postpilot.md` exists. Not in Locus.

### 4d. What a person still does outside Locus

| Job | Where today |
|-----|-------------|
| Design an email (layout, images, blocks) | Klaviyo editor, Figma or Canva |
| Write the email copy | Claude chat, the Lucky copy skill, Google Docs |
| Build or edit a flow (steps, delays, splits, filters) | Klaviyo |
| Turn one flow message on or off | Klaviyo |
| Build a segment (without writing JSON) | Klaviyo |
| Set up an A/B test and read it | Klaviyo |
| Build or edit a popup, read its submit rate | Klaviyo (or the Shopify theme) |
| Send a test email to yourself | Klaviyo |
| Send or schedule an SMS campaign | Klaviyo, Attentive |
| Check deliverability by inbox, sending domain health | Klaviyo, Google Postmaster |
| Clean the list (suppress, sunset) | Klaviyo |
| Create coupon codes for a send | Shopify + Klaviyo |
| Plan the email calendar for the month | Sheets, Asana, the BF hub chats |
| Get the client's yes on an email before it goes | Slack, Klaviyo preview links |
| Tell the client what was sent and how it did | Slack, the weekly report (email is a small section) |
| Sync a segment to Meta as an audience or exclusion | Klaviyo's Meta integration, Ads Manager |
| Email the giveaway list, BOGO reminders (the Grunk miss on 11-09: "the list was never emailed") | Klaviyo, nobody owned it |
| Attentive everything (Ice & Gold) | Attentive |
| PostPilot postcards (Lucky) | PostPilot |

---

## 5. Recommendations

### 5a. The Email and SMS section, designed in words

**Where it lives.** Its own top-level item, "Email and SMS", next to Ads. Not under Money. Money keeps one line that says how much email made and links across.

**Three views.**
- Agency view: the board. One row per brand. This is the screen the team opens on Monday.
- One brand: six sub tabs (below).
- Client login: the same six sub tabs, minus operator plumbing. Write buttons become "Ask Mobius to change this" (a Request) unless Cole decides clients may write.

**Every sub tab starts with one line that says what it is for and one sentence that is the answer.**

**Sub tab 1. Overview** ("Is email doing its job?")
- One sentence: "Email and SMS made $12.0K in 30 days, 23% of the store. Flows $4.3K, campaigns $7.3K."
- 4 tiles: revenue (Triple Whale, with Klaviyo's number as a small second opinion), share of store vs the brand's own goal, flows vs campaigns (from Klaviyo), list size and net growth.
- "Needs a look" list: the flags that exist today (spam over 0.1%, bounce over 2%, core flow missing or off, a scheduled send with no audience, key going stale).
- "Next 7 days": what is scheduled, what is drafted, what is on the calendar with no email yet.
- "Last 7 days": what went out, each with one result.

**Sub tab 2. Campaigns** ("What did we send and what is going out?")
- Top: Upcoming (drafts and scheduled) as cards with the email thumbnail, audience, size, send time. Buttons: Schedule, Move, Unschedule, Cancel, Duplicate, Edit subject and preview, Send for client approval.
- Then: Sent, the table that exists today, with the audience column added and a date range that works.
- Then: Subject lines and send times (exists).
- New: A/B results per campaign when one ran.
- New: "By audience": revenue per recipient per segment sent to.

**Sub tab 3. Flows** ("Which automations are on, and are they earning?")
- A checklist of the core flows by trigger type, not name: welcome, browse abandon, cart abandon, checkout abandon, post purchase, winback, sunset, back in stock, review request. Each: live or not, revenue per recipient vs the benchmark for that flow type, last edited.
- Then every flow as today, with expand to messages.
- New: the flow drawn as a simple strip (trigger, wait 1 hour, email 1, wait 1 day, SMS, ...). Read-only first.
- Actions: flow status (exists), message on or off (new), open the message and suggest new copy (Strategist), "this flow has not been touched in 9 months" nudge.

**Sub tab 4. List and forms** ("Is the list growing and where from?")
- List size, joined, left, net, by day. Email and SMS apart.
- Forms and popups: views, submits, submit rate per form, by device. Flag any under 2%.
- Segments: full table with size and 30-day change. Star the ones we send to.
- Predictive (if the brand has enough data): average predicted CLV, share at high churn risk, people expected to order in the next 30 days.
- Actions: create a segment from plain words (Strategist writes the JSON, shows it in words), rename, **Sync to Meta** (as an audience or as an exclusion).

**Sub tab 5. Deliverability** ("Are we landing in the inbox?")
- The six rate lines that exist today.
- By inbox: Gmail, Yahoo, Apple, Outlook: open, click, bounce, spam.
- Suppressed count and why. Unengaged share of the list.
- A plain verdict: "Healthy" / "Watch" / "Fix now", with the one thing to do.

**Sub tab 6. Changes** ("What did we change and why?")
- The Change Log filtered to email. Who, when, what, why. Undo where possible.
- This is also what the client sees as "what we did" (same idea as Ads > Updates).

**Agency board (Agency view).** The 16-column board that already exists, cut to 8 columns by default (revenue, share of store, flows vs campaigns, list growth, missing core flows, deliverability verdict, next send, needs a look), plus a "This week across clients" strip: every scheduled send, every draft waiting on approval.

**Write actions, in order of value.**
1. Schedule, move, unschedule, cancel, duplicate a campaign (exists).
2. Flow live / manual (exists).
3. Edit a draft's subject, preview, audience (built, needs a button).
4. Send for client approval, then schedule on yes (Requests already has approvals; add kind `email`).
5. Sync a segment to a Meta custom audience, and keep it fresh daily. Uses `meta_write` rails and the Change Log.
6. Create a segment from words (built in the chat; add a button and a plain-words preview).
7. Flow message on or off.
8. Create an SMS campaign draft.
9. Create a coupon code set for a send (Shopify write + Klaviyo coupon).
10. Draft an email from a brief: Strategist writes copy in the brand voice into a template clone. Design stays in Klaviyo for now.
Rules stay as they are: preview first, never "send now", log everything, and the client-facing "why" line.

### 5b. The list

| # | Do | Kind | Why | Size |
|---|----|------|-----|------|
| 1 | Add `email` to `VIEW_BOTH` so the all-brands board opens in Agency view | fix | It is built and hidden | S |
| 2 | Take the flows vs campaigns split from Klaviyo `daily`, not Triple Whale | fix | Blank for Lucky and Grunk, wrong for Bonk | S |
| 3 | Ice & Gold reads $0 because the Attentive read uses the ad-level table, which drops clicks with no ad id. Read `tw_orders.source` instead (Email page and Integrations card), and say "not tracked" when there is nothing | fix | A real zero and a missing link look the same | S |
| 4 | Move Email and SMS out of Money into its own top-level item | move | It is a channel you run, not a money report | S |
| 5 | Rename the tab "Email and SMS" everywhere; drop "Klaviyo" as a tab name; one breadcrumb | rename | Three names today | S |
| 6 | Split the page into 5 or 6 sub tabs (Overview, Campaigns, Flows, List and forms, Deliverability, Changes) | split | 12 cards in one scroll | M |
| 7 | Put "Drafts and scheduled" first on Campaigns, with thumbnails | move | It is the to-do list and sits at card 9 | S |
| 8 | Add buttons for the four writes that only the chat has (edit draft, new list, new segment, rename) | build | Already built and tested offline | S |
| 9 | Add undo records to flow status, schedule, cancel, duplicate | fix | Risky writes have no undo row | S |
| 10 | Decide: may a client login write to Klaviyo? If no, swap buttons for "Ask Mobius" | decide | Today any client can cancel a send | S |
| 11 | Hide key and scope instructions from client logins | fix | Internal plumbing on a client page | S |
| 12 | One core-flow detector, by trigger type, shared by the board, the Flows tab and Leaks | merge | Three detectors, name-based | M |
| 13 | One benchmark table, per flow type and for campaigns, shared with Leaks | merge | Two sets today | S |
| 14 | Per-brand email goal (share of store, revenue per recipient) on the Goals screen | build | "25 to 35%" for everyone is not a goal | S |
| 15 | Count every starred segment and cache lists and segments nightly in D1 | build | "Biggest segments" is the first four | M |
| 16 | Show the audience on each sent campaign and a "by audience" table | build | Data is already pulled | S |
| 17 | Forms and popups: pull forms + form reports, show submit rate | build new | Biggest missing Klaviyo area; list growth has no "where from" | M |
| 18 | Deliverability by inbox (group reports by email domain) | build new | The Gmail and Yahoo rules are by inbox | M |
| 19 | Segment growth over time | build new | Tells us if the engaged list is shrinking | M |
| 20 | A/B test results | build new | Tests run in Klaviyo and nobody reads them here | M |
| 21 | Flow structure strip (read-only) and message on or off | build new | "What is live right now" for email | M to L |
| 22 | Sync a segment to a Meta audience or exclusion, daily refresh | build new | Ties email to the ad account; today done by hand or not at all | L |
| 23 | Email approval: send a draft to the client through Requests, schedule on yes | build new | Approvals live in Slack today | M |
| 24 | Email calendar: planned sends on the Calendar per brand, from a simple monthly plan, checked against what is really scheduled | build new | The Grunk BOGO email was never sent because no one owned it | M |
| 25 | Predictive numbers (CLV, churn, next order) on List and on Customers | build new | Klaviyo has it per profile; needs a nightly sample or a segment-based read | L |
| 26 | Store daily Klaviyo numbers in D1 (not only a 6-hour cache) | build | No history past 180 days, no year-over-year for BFCM | M |
| 27 | Email section in the weekly client report from the same data | build | Clients see ads in depth and email as one line | M |
| 28 | SMS draft campaigns | build | Page says SMS, cannot make one | S to M |
| 29 | Coupons: create a code set for a send | build new | Done in Shopify by hand | M |
| 30 | Reviews (Klaviyo Reviews) | build new, later | Only if a brand uses it. UNVERIFIED which do | M |
| 31 | Attentive direct connection (API key, subscribers, sends through webhooks) | build new, later | Only Ice & Gold, and Fela runs it | L |
| 32 | Postscript | do not build | No client on it | - |
| 33 | PostPilot for Lucky | later | One brand; start with a manual cost and send log on the Calendar | S |
| 34 | Remove the Triple Whale "Each brand" table from the all-brands view once the Klaviyo board is the default | remove | Same brands, weaker data | S |
| 35 | Fix the `verifyKey` precedence line | fix | Works by luck | S |
| 36 | Confirm each write kind once against the real API on a test draft and note it | verify | Notes say mocks only | S |

### 5c. Order I would do it in

1. Fixes 1, 2, 3, 5, 11 (one small pass; the page stops lying).
2. Move and split: 4, 6, 7, 34.
3. Unhide what is built: 8, 9, 16, 12, 13.
4. The Monday screen: agency board + email calendar + approvals (24, 23).
5. New data: forms (17), by inbox (18), segment growth (19), A/B (20), stored history (26).
6. The Meta tie-in (22), then flow strip (21), then predictive (25).

---

## 6. What I could not verify

- How the page looks and behaves in a browser (no UI session used). The Agency view finding is from code only.
- Whether any Klaviyo write has been used live since 2026-10-09.
- Today's exact Klaviyo API surface for forms reports, segment reports, reviews, flow create, and grouping reports by email domain or A/B variation. Listed from knowledge, not checked against the docs today.
- What Attentive and Postscript expose for campaign reporting.
- WelLTV's actual feature list. I did not open it. The gap list above is against "what Klaviyo offers", which is the fairer yardstick.
- Why Ice & Gold reads $0 from Attentive: now explained from code (see P4), but not proven on a raw Triple Whale order.
- Party Patch, Dartee and Bonk key state beyond what the integrations report and code notes say (Bonk and Dartee showed "ok" live; the report was cut off at 60,000 characters before the rest).
- Who calls `POST /api/calendar/plan`.

---

## Verification

Second pass by a skeptic, 2026-11-23. Read-only. Every verdict says where it comes from. Live calls made: `/api/hub/email?act=all&days=30`, `klaviyo` overview for Lucky, `/api/klaviyo?what=can` for Lucky, `klaviyo what=attentive` for Ice & Gold. No writes.

| Claim | Verdict | What is true |
|-------|---------|--------------|
| P1. All-brands email board cannot be opened in Agency view | CONFIRMED [code] | `email` is not in `VIEW_BOTH` or `AGENCY_ONLY` (`PF/index.html:5414-5415`), so `tabScope` is `client`. `tabInView` hides it and `show()` switches to the last client (`index.html:5817-5821`). `email()` with no brand and `emailBoard` (`PF/v2.js:2878, 2926-2931`) are dead for everyone. Not seen in a browser. |
| P2. Campaigns and Flows tiles are empty or wrong | CONFIRMED [live] | Same numbers today: Lucky $16,379 with campaigns null and flows null. Grunk $9,394, both null. Bonk $3,460 with $125 + $254 (one day only). Party Patch $7,059 with $3,497 + $449. Also Yak $359 with campaigns $144, flows null. Only Dartee adds up ($7,344 + $4,284 of $11,998). The fix is smaller than the report says: `klRoll` already gives `flow` and `camp` from Klaviyo and the hidden board already uses them (`v2.js:2899`). |
| P3. Two sources of email revenue on one page | CONFIRMED [code] | Top tiles and chart come from `tw_daily` through `PF/worker/src/hub.js:1298-1301`. Everything under "From Klaviyo" is the brand's own key. Extra: the Triple Whale tile is labelled `src: 'KLAVIYO'` (`v2.js:2936`), so the two halves carry the same badge. |
| P4. Ice & Gold shows $0 | CONFIRMED [live], cause was WRONG | Live: 0 revenue, 0 orders, no days. The report guessed tagging or naming. The code says the read can never work: see the corrected P4. Also new: the hub returns `share: 0` (not null) for Ice & Gold, so the Share tile reads "0%, Under the healthy range". |
| P5. Segment counts mostly blank | CONFIRMED [live + code] | Lucky today: 4 of 8 segments `profiles: null`. `withCounts(..., 4)` at `klaviyo.js:345`. |
| P6. Stale with no sign | CONFIRMED [live] | Lucky overview: `stale: true`, `cached_at` 12:21 UTC. The page prints "as of" only from the daily read (`v2.js:3056`). |
| P7. Core flow detection by name | CONFIRMED [code], detail fixed in place | Three detectors, not two. Leaks uses the weekly AI check, not trigger type. |
| P8. 25 to 35% hard-coded | CONFIRMED [code] | `v2.js:2937`. Note it only tests `>= 0.25`, so 48% (Party Patch, live) also says "In the healthy range". |
| P9. One fixed benchmark set | CONFIRMED [code] | `BENCH` at `v2.js:2490`; `FLOW_RPR` in `AH/leaks.js:66`. |
| P10. 60 sent, 25 upcoming, 90 days fixed | CONFIRMED [code] | `klaviyo.js:249-250`. Extra: the card says "N sent in 90 days" but the list is "the last 60 sent", whatever the dates. |
| P11. `verifyKey` precedence | CONFIRMED [code], harmless | `klaviyo.js:61`. Every path still returns the right name. Cosmetic. |
| P12. No SMS drafts | CONFIRMED [code] | `klaviyowrite.js:228`. |
| P13. No undo on flow status, schedule, cancel, draft, duplicate | CONFIRMED [code] | Those call `logChange` only. `recordWrite` is used from line 317 on (list, segment, rename, draft edit). |
| Client login can write to Klaviyo | CONFIRMED [code] | `AH/brandguard.js:335-337` has no field limits. The handler (`AH/worker.js:9458-9467`) has no client check of its own. `clientTabOk` lets `email` through (`index.html:5386-5388`). |
| Four writes have no button (edit draft, new list, new segment, rename) | CONFIRMED [code] | The page only wires `flow_status`, `schedule`, `unschedule`, `cancel`, `duplicate`, new draft (`v2.js:3046-3099`). |
| `what=lists / segments / metrics` not cached, no screen | CONFIRMED [code] | `CACHED` set at `klaviyo.js:138`. `what=flows` is also uncached. |
| Nothing in the UI calls `POST /api/calendar/plan` | CONFIRMED [code] | Only the route and its comment exist. But the Calendar DOES draw what is pushed there (see Missed 3). |
| Postscript and PostPilot: no code | CONFIRMED [code] | Only the regex in `PF/worker/src/season.js:496` and `worker.js`. No PostPilot string anywhere in the repo's code. |
| Lucky live facts (20 lists, 30 segments, 8 live of 31, 37,015 SMS, all write scopes) | CONFIRMED [live] | Live flows today: three PGA Welcome flows, three waitlists, Winback, Sunset. No cart, checkout, browse or post purchase flow is live by name. |
| "Locus reads about 40% of the Klaviyo API", "pull 12, show 10, act on 4 of 30" | UNVERIFIED | The table rows match the code. The share is the writer's count against a list from memory, not against Klaviyo's docs. |
| Other brand numbers in 1g (Grunk 15 of 47, Yak 3 of 5, VetriPaws) | UNVERIFIED | Not re-read. Dartee, Bonk, Party Patch money matches the live hub read. |
| Klaviyo API facts (forms reports, segment reports, by-inbox grouping, flow create, reviews, predictive fields) | UNVERIFIED | Not checked against today's docs by either pass. Check before sizing items 17 to 20 and 25. |
| WelLTV feature comparison | UNVERIFIED | Nobody opened WelLTV. The report measures against Klaviyo, not WelLTV. |

Net: no claimed bug was wrong. One cause was wrong (P4) and is fixed in place. One detail was loose (P7) and is fixed in place.

## Missed

Things in this area the first report did not list. All [code] unless marked.

1. **The client call screen has its own Email section.** `PF/callscreen.js:821, 1018-1037`: "Email results" with tiles, "Campaigns sent last week" (sortable) and "Flows". It reads `what=campaigns` and `what=flows_report`. This is a fourth email surface and the one clients actually get walked through. It mixes Triple Whale sales with "Klaviyo's count" in the same tiles. The redesign should feed it from the same Overview data.
2. **The call screen also tags Change Log rows as "Email change"** (`callscreen.js:1122, 1137`). So email changes already show to a client on the call, just not on the Email page. Sub tab 6 "Changes" can reuse this.
3. **Planned sends already exist on the Calendar.** `PF/calendar.js:393-455`: planned email and text sends draw as outlined pills, turn solid when Klaviyo has them, each with a purpose colour and a sheet ("Planned, not in Klaviyo yet", "Open the plan"). The store is `settings calplan:<brand>`. There is no form to add one; only an API push fills it. So recommendation 24 (email calendar) is half built: it needs an "Add a planned send" form, not a new feature.
4. **Calendar posts email to clients.** `AH/calendar.js` `clientMessages`: the Monday "This week and next" client post lists scheduled Klaviyo sends. Off until `settings.calendarClient` is on.
5. **The Day check and "What moved" watch email.** `PF/worker/src/hub.js:188` ("Email revenue" is one of the moved tests) and `hub.js:274` (`email_sent`: did a campaign go out that day). Both use the Triple Whale campaign metric that P2 shows is empty for Lucky and Grunk. So "a campaign went out" is never true for those brands. Same root cause as P2, second place it bites.
6. **The War Room depends on email source.** `PF/worker/src/season.js:494-525`: first orders whose last click was email or SMS are taken out of new-customer revenue. This is the number the Black Friday ladder scales on. It reads `tw_orders.source` by name match, the same read the Attentive page should use.
7. **Dead fields on the hub read.** `/api/hub/email` returns `email_clicks` and `sms_clicks` (`hub.js:1300`). Live: null for every brand. Nothing in `v2.js`, `index.html` or `callscreen.js` reads them. Remove or wire.
8. **The Strategist has more reach than the page.** `klaviyo_read` takes `campaigns, flows, flow, lists, segments, audiences, templates, daily, can` (`klaviyowrite.js:486-487`). The Claude Code MCP tool only documents `daily, flow, templates, audiences, attentive` (`AH/mcp.js:315`); `campaigns`, `flows_report`, `message`, `lists`, `segments`, `metrics` work through `locus_get /api/klaviyo` but are not named. Small doc fix.
9. **`klaviyo_campaign_schedule` and `klaviyo_flow_status` are card-only** (`AH/allwrite.js:68` `CARD_ONLY`): the Strategist can never do them without a tap. Good rule; the report's table says "card only" for schedule but not for flow status.
10. **A Strategist "what can I change" check covers Klaviyo** (`AH/allwrite.js:50-52`, `AH/extwrite.js:153`), and `undo_change` covers the four undoable Klaviyo writes for 24 hours.
11. **A knowledge file for email exists**: `docs/strategist-brain/knowledge/email-sms.md` (and `retention-ltv.md`). It holds the thresholds the page hard-codes. One source for benchmarks should be this file or `leaks.js`, not a third copy.
12. **Onboarding and access.** New client to-do has an email step with the Klaviyo key and the clicks (`AH/todo.js:17-18`). Brand > Access tracks `acc_klaviyo` (`PF/brand.js:1232`). Onboarding questions mention Klaviyo (`onboard/questions.js`). The email tool switch (Klaviyo or Attentive) is `PUT /api/brand-links {email_tool}` (`AH/worker.js:9649-9653`).
13. **Old nav still has a top-level "Email and SMS" group** with one tab called "Klaviyo" (`index.html:5264`). The v4 nav moved it under Money and renamed it "Email". So Cole's ask ("its own item") is a return to the old spot, with sub tabs this time.
14. **In-app help exists for the page**: `PAGE_HELP.email` (`index.html:5091`) and the guide line at `3360`. Both describe a read-only report. Neither says you can schedule, cancel or switch a flow.
15. **Smoke check coverage is thin**: only `overview` and `campaigns` per brand (`AH/smoke.js:93-94`). `daily` and `flows_report`, which most cards need, are not checked. `/api/hub/email` for "all" is not checked either, which is how P1 went unseen.
16. **Email is a Range tab but only half obeys it** (`index.html:5246` `RANGE_TABS`). Already in P10; noted here because the picker is offered by the shell, not the page.
17. **Lucky has no cart, checkout, browse or post purchase flow live** [live]. The first report has this as a table note. It is the single biggest money finding in the area and should be in section 0. Leaks only prices welcome and post purchase (`leaks.js:392`), so a missing cart flow shows with "not priced".
18. **Client view wording**: the lock note with key scope steps (`v2.js:2987`) only shows when a scope is missing. Live, Lucky has every scope, so a Lucky client would not see it. The risk is real but only for brands with a read-only key. UNVERIFIED which brands those are today.

Changes this makes to the recommendations:
- Item 2 is size S for certain (the Klaviyo split is already computed in the browser).
- Item 3 has a known fix (read `tw_orders.source`), and it also fixes the Integrations card.
- Item 24 is "add a form to the planned sends that already draw", size S to M.
- Add: fix `email_sent` in the Day check for brands with no Triple Whale split (same change as item 2, server side).
- Add: feed the client call screen's Email section from the same data as the new Overview.
- Add: smoke-check `daily`, `flows_report` and the all-brands hub read.
