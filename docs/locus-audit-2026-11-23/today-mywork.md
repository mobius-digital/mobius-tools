# Locus audit: Today (Morning, Leaks, Day check) and My work

Date: 2026-11-23. Read-only. Nothing was edited, sent or changed.
Paths are relative to the repo root. "From code" = read in the source. "From live data" = read through the Locus read tools today (as Cole, owner). UNVERIFIED = could not be checked without a browser session or a client login.

Short answer: the pieces are good, but the first screen is not the right one for anybody yet. Morning is a money page, not a "what do I do today" page. The best "what needs you today" list Locus builds is the Slack morning card, and it is not in the app. My work is mostly Slack mention noise. Leaks shows a headline number that is wrong by design. Day check answers a question nobody asks most days.

---

## 1) Inventory

### Rail group: Today (index.html:5295, rail button index.html:2322)

| Page / part | What it shows | Data source | Who it is for | What you can do |
|---|---|---|---|---|
| **Morning, one brand** (v4.js:79-143) | Yesterday's kept, month ring, "Needs you", four tiles, revenue by channel, site funnel, calendar | see rows below | Team and client | Mostly read. Buttons jump to other pages |
| Top bar button "Client call" (v4.js:88) | Door to the shared-screen client call | none | Team only, one brand | Opens `ccall` |
| "You need to do" card (todo.js:45-71) | Onboarding steps still on Mobius (send Shopify request, paste Klaviyo key, paste Clarity token). Also drawn on the Agency board for every brand (v4.js:360) | account-health `/api/ask/todo` | Team only | Open setup, open link, paste a key, "I sent it", "Not needed" |
| Leak strip (leaks.js:341-366) | One line: "Brand is leaking about $X a month", count, biggest leak | account-health `/api/leaks` | Team and client | "Open leaks" |
| "Needs you" strip or card (v4.js:59-76, 134-135) | Up to 3 items: ad sets to change, tests to call, the next calendar date | profit `/api/hub/today`, `/api/season` | Team and client | "Open calls", "Call it", "Calendar" |
| Yesterday receipt card (v4.js:24-39) | "You actually kept $X": sales, each cost, kept, vs a normal day. Then the morning line with "Ask" | profit `/api/hub/kept` | Team and client | Ask Locus about the line. "Open the cost check" when costs are broken |
| Month ring card (v4.js:45-56) | Month to date against plan by now, where it lands | account snapshot (`/api/overview`) | Team and client | "P&L", "Set the goals" |
| Four tiles (v4.js:109-114) | Revenue, Orders, Ad spend, MER for the picked range, with sparklines | account snapshot | Team and client | Tile opens Store or All channels |
| "Where revenue came from" (v4.js:117-122) | Share bar per channel, ROAS, first orders | profit `/api/hub/paid` | Team and client | Channel opens its page |
| "Site funnel" (v4.js:124-131) | Visits, add to cart, orders, against a benchmark | profit `/api/hub/store` | Team and client | Read only |
| "On the calendar" card (calendar.js:853-890) | Live now, coming up in 14 days | calendar data | Team and client | Opens the event or the Calendar |
| **Morning, Agency view** "every brand" board (v4.js:313-361) | "The book, yesterday" total kept, count chips, one row per brand: kept vs normal, month ring, why it needs you, the week | `/api/hub/kept`, `/api/hub/command`, account-health `/api/command/work` (Asana), `/api/hub/today`, `ovTodayLoad` | Team | Row opens the brand's Morning. Chips open Calls, Reports, Daily |
| **Leaks, one brand** (v2.js:1020-1028, leaks.js:375-403) | Every leak ranked by estimated dollars a month: Google, Meta, TikTok, funnel, landing pages, email. AI cross-check verdict per leak. What was checked. "What the team taught it" | account-health `/api/leaks` (leaks.js, leakctx.js) | Team and client | Add negative keyword in Google Ads (one or all, with Undo), Make it a task, Put it on the call, Push back, Run the AI check (about 6 cents), Go with the team / Go with Locus, Remove a lesson |
| **Leaks, Agency view** (leaks.js:409-432) | One row per brand: its biggest leak, dollars, count, AI check date | `/api/leaks` per brand, three at a time | Team | Row opens that brand's Leaks |
| Leak modals (leaks.js:143-167, 271-302) | Push back form, negative keyword confirm, Add all N, Saved result | `/api/leaks/lesson`, `/api/leaks/apply`, `/api/leaks/undo`, `/api/leaks/decide` | Team and client | Writes to Google Ads and to the lessons table |
| **Day check** (page id `yesterday`, desk.js:168-203) | "Was it an off day, or was it us?" One verdict a day from 4 signs (3 for a client). 30 day squares. The signs for the picked day. "Our brands that day" table | account-health `/api/metaday` | Team and client | Click a day |
| Day check "Right now" card (desk.js:209-235, checknow.js) | Today so far against a normal day by this hour, per brand, plus outages | account-health `/api/daycheck/now` | Team and client | Refresh, "What are advertisers saying?" (paid web search) |
| Day check verdict box (`fillVerdict`, desk.js:200) | A written read of the day | account-health `/api/daycheck` | Team and client | Read |

### Rail group: My work (index.html:5296, rail button index.html:2323)

| Part | What it shows | Data source | Who | What you can do |
|---|---|---|---|---|
| Person switcher (mywork.js:187) | Cole sees every teammate. A teammate sees only themself | account-health `/api/mywork` (mywork.js:274-292) | Team only | Switch person |
| Four counts (mywork.js:201-206) | For today, Late, This week, From Slack | same | Team | Read |
| Brand chips (mywork.js:207) | Filter by brand, inside the page | same | Team | Filter |
| Today list (mywork.js:210) | Slack tags, tasks due today or with no date, cards due today or tomorrow | Locus Tasks, Production cards, indexed Slack, Monday call | Team | Add a task for today. Tick. Open in Slack, open the card, open the task |
| Late list (mywork.js:211) | Past due cards and tasks | same | Team | Tick, open |
| This week (mywork.js:212) | The rest, grouped by brand, with Monday plan lines | same | Team | Tick, open |
| 5am DM card (mywork.js:215) | A preview of the Slack DM this person gets at 5am | built server side (mywork.js:213-266) | Team | Read only. No on/off switch here |
| Brainstorm (mywork.js:216) | A private note pad that saves as you type | `p_mywork_note` | Team | Type. "Save to ideas" |
| Saved: Ideas and Ads (mywork.js:217) | Ideas kept from Brainstorm. Ads saved by typing a name and link | `p_mywork_saved` | Team | Add, remove |

### Things in this area that are not pages

| Thing | What it is | Where |
|---|---|---|
| Nudge badge in the top bar (nudge.js) | A count that opens a stack of one-sentence items: cut, trim, scale, refresh, fix, "what moved yesterday". Do it, Done, Not now (24 hours) | On every page. Reads `/api/hub/today` and `/api/hub/moved` |
| Morning line Slack DM (morning.js) | One sentence per brand at 7am Central, per person who switched it on | Settings > Your profile (hero.js:115-135) |
| Morning card (morningcard.js) | One Slack post per brand in the internal channel at 5am: the tasks a person must do today, by lane, with tags | Slack. An on/off switch and a per-brand preview sit in Agency settings (index.html:12897-12910) |
| My work 5am DM (mywork.js:241) | The person's list as a DM. On for Noma and Ahsan by default (mywork.js:45) | Slack only |
| Today's calls post (todaypost.js) | Old daily Slack post of the ad calls. Off while the morning card is on (todaypost.js:15) | Slack only |
| Alerts (alerts.js) | Rules like "tell me if revenue is under half of normal by noon" | Lives on Reports > Dashboards, not on Today |

---

## 2) What each view sees

### Agency view (team, all brands)

- **Today > Morning** = the brand board (v4.js:313). Good idea. Rows are ranked by "what needs you".
- **Today > Leaks** = one row per brand.
- **Today > Day check** = same page as one brand.
- **My work** = the person's list across brands.

### One brand picked (team)

- **Morning** = the money page for that brand, plus "You need to do" and the Client call button.
- **Leaks** = the full list.
- **Day check** = same page. The verdict, the signs and "Our brands that day" still show every brand. Only the "Right now" card follows the picker (desk.js:211, 218 pass `act`).
- **My work** = unchanged. It ignores the brand picker.

### Client login (one brand)

- **Morning**: yes. Same page minus "You need to do" and the Client call button, plus a welcome card (index.html:5950).
- **Leaks**: yes. Minus "Make it a task", "Put it on the call" and the AI check button (leaks.js:111, 133).
- **Day check**: yes, with 3 signs instead of 4 (desk.js:177).
- **My work**: no (index.html:5386).

### Shown in the wrong view

1. **Day check shows every brand when one brand is picked.** From code: the page calls `/api/metaday?days=30` with no brand (desk.js:172) and decides "agency" by how many brands the login has (desk.js:177), not by the picker. So Cole on Dartee still sees "Our brands that day" with all nine. From live data: the table returned 9 brands.
2. **My work ignores the brand picker.** From code: `/api/mywork` takes no brand (mywork.js:227). The page has its own brand chips (mywork.js:207). Two brand filters on one screen, and the top one does nothing.
3. **A client sees "Needs you: 4 ad sets to change. Open calls."** From code: the queue is not gated for clients (v4.js:133-135). The client does not make ad calls. For them this should read "what we are doing" or "what we need from you".
4. **A client can write to Google Ads from Leaks.** From code: `POST /api/leaks/apply` is on the client rules (account-health brandguard.js:322) and the "Add negative" and "Add all N" buttons are not hidden for clients (leaks.js:94-97). The worker header says so on purpose (account-health leaks.js:37-39). Cole should decide if he wants this.
5. **A client can settle team disputes on Leaks.** From code: Push back, "Go with the team / Go with Locus" and Remove a lesson are all open to a client (brandguard.js:326-328, leaks.js:111, 141). "What the team taught it" lists teammates by name and role (leaks.js:141).
6. **A client reads internal cost talk on Leaks.** From code: before a brand's first AI check the bar says "about 6 cents a brand" to clients too. After a check it shows the real cost instead, for example "(10 cents)" (leaks.js:128-136). The button is hidden for a client. Each leak shows an owner line like "Cole, meta buyer" (leaks.js:109), and the Push back form lists seven teammates by name to a client (leaks.js:118, 148).
7. **A client sees two Day check buttons that do nothing extra.** From code: Refresh and "What are advertisers saying?" are drawn for everyone (desk.js:213). The server strips `fresh` and `web` for a client (brandguard.js:235). The buttons spin and return the same cached answer.
8. **The nudge badge is not gated for clients, and a client can write to Meta from it.** From code: `refresh` only checks for a session (nudge.js:257-260) and nudge.js has no client check anywhere. `POST /api/meta/write` and `POST /api/meta/undo` are on the client rules in both workers (account-health brandguard.js:289-291, profit brandguard.js:289-290), with the comment "Meta, Google and Klaviyo changes go through the SAME propose / confirm path the team uses". So a client can press "Do it" and pause an ad set or change a budget on their own brand. This is by design (the 2026-10-10 "brand edition"), not a slip. Not tested with a real client session.
9. **Agency board lists brands that are not ours to run.** From live data (`/api/hub/command`): Dental Fresh and Veterinary Formula both carry the reason "No new Meta ad in 19 days". From code: Veterinary Formula has store numbers, so it is a full row with that warning. Dental Fresh has no Triple Whale shop, so the board drops it into the quiet line "Not on Triple Whale yet" (v4.js:308-309, 329) and its warning does not show there (UNVERIFIED on screen). Both are still counted in Day check's "Our brands" sign (9 brands) and both raise "Something looks off" on Right now. Cole said on 11-20 that Synergy is not ours yet. There is a paused flag (The Golf Sock uses it) but no "onboarding, hands off" state.

---

## 3) Problems

### 3.1 Is Morning the right first screen?

| Person | What they need at 8am | What Morning gives | Verdict |
|---|---|---|---|
| **Agency owner (Cole)** | Which brands are in trouble, what is waiting on me, what is live, what did the team do | Agency board: kept yesterday, month ring, reasons. Close. But "waiting on me" is on My work, and "what is live in the ad accounts" is nowhere | Half right. Needs My work merged in and a "live now" column |
| **Strategist (Noma, Ahsan)** | My briefs due, cards in review, what the client asked, which ads are tiring | A money receipt and a site funnel | Wrong page. Their home is My work |
| **Media buyer** | Today's ad calls, budgets, what is live, tracking gaps | "N ad sets to change. Open calls." One line | Wrong page. Their home is Ads > Calls |
| **Client** | Are we making money, what did the agency do this week, what do you need from me | Kept, month ring, tiles, funnel, plus "ad sets to change" | Mostly right for money. Missing "what we did" and "what we need from you" |

Summary: one page tries to serve four people. It should be one Home with a different top block per person, not a different rail.

### 3.2 Confusing labels

- **"Today"** (rail group) holds a page about yesterday (Morning leads with "Yesterday, Sun Nov 22"), a page called "Day check" whose page id is `yesterday`, and Leaks, which is a 30 day read. Nothing under Today is about today's work.
- **"Morning"**: a time of day, not a job. Cole opens it at 5pm too. Rename to Home or Overview.
- **"Day check"**: unclear. The real question is "Was it a bad day on Meta for everyone?".
- **Two things are both called a "bad day".** From live data: the agency board says "Bad day yesterday: revenue, MER, cost per new customer off its normal" for Dartee, and that reason links to Day check (`go: yesterday`). Day check then says "Normal day on Meta, 0 of 4 signs". One is the brand's own day, the other is the market. Same words, opposite answers.
- **"Leaks"**: a fine word, but it mixes three different things: ads to cut (already on Ads > Calls), search terms to block, and email flows in draft.
- **"Needs you"** on Morning vs **"You need to do"** right above it (todo.js:53) vs **My work**. Three to-do lists with three names on or next to one page.
- **"Open calls" / "Call it" / "tests to call"** (v4.js:64-65) on a page that also has a "Client call" button (v4.js:88). This is the "Calls reads like a meeting" problem, on the first screen.
- **"The book, yesterday"** (v4.js:342). Trader slang. Say "All brands, yesterday".
- **"You actually kept"** is good plain English. Keep it.
- **"Kept $-442"**. From live data: the Dartee line reads "Dartee Golf kept $-442 yesterday on $441 of sales". The page patches it to "-$442" (v4.js:38) but it still says "kept". The Slack DM and the morning card send it raw ("Yesterday kept $-442"). It should say "lost $442". The hero above it already does (v4.js:33).

### 3.3 Missing purpose line

- **Morning has no purpose line at all.** From code: `TAB_PURPOSE` has entries for mywork, leaks and yesterday (index.html:3649, 3655, 3656) and none for `morning` or `month`.
- **Every purpose line is hidden anyway.** From code: `pageHead` writes the line (index.html:3824) and lx.css:37 hides it (`.ph > div > .ph-sub{display:none}`). v2 pages also strip it (v2.js:1008). It only shows inside the "..." menu (index.html:3829). So Cole's complaint "pages do not say what they are for" is true on every page in this area. The comment at index.html:3642-3647 says the line must be "permanently under the heading, not in a modal". The code no longer does that.
- **Stale help copy.** From code: the Morning brief still says "Read the river" (index.html:3278). The river was replaced by receipt rows (v4.js:22). The old Today brief says "Make the change in Ads Manager, then press Done" (index.html:3281).
- **Slack points at a page that is gone.** From live data: today's Dartee morning card says "26 in all on Overview". The morning DM links `?open=overview` (morning.js:36-37). Overview now redirects to Morning (index.html:5803) and the leaks are on Today > Leaks.

### 3.4 Bugs and wrong numbers

1. **The leak strip adds up numbers the page says not to add up.** From code: the strip sums every leak to act on (leaks.js:354-355). The full Leaks page does the same in its "add up to about" line when folded (leaks.js:395). The API note says "They overlap, so do not add them up". From live data, Dartee (re-read 11-23, 5pm Central): 21 priced leaks to act on sum to $73,061 a month, so Morning says "Dartee Golf is leaking about $73.1K a month" in red. Dartee sells roughly $55K a month (UNVERIFIED, not re-pulled). $52,871 of it is one benchmark guess ("No live welcome flow") that the AI itself marked "Check first" and called "a benchmark estimate, not what this brand earned".
2. **"Check first" leaks count as money lost.** From code: `ACT_ON` only drops "look elsewhere" and "check the numbers" (leaks.js:369). From live data: 16 of Dartee's 26 leaks are email (12 flows in draft, 4 "no live flow"). 5 of the draft flows are Early Bird flows that all went draft on Nov 21, which the AI itself says "may have been a planned end to a promo".
3. **Morning contradicts itself on Lucky.** From live data: the morning line says "Lucky Golf... Nothing to change." `/api/hub/today` returns 2 "mixed" rows for Lucky. The queue counts mixed rows (v4.js:60), so the same page says "2 ad sets to change". The count behind the line (`to_change: 0`) and the queue use different rules.
4. **Kept is only trustworthy on 4 of 11 brands.** From live data: 3 brands have no numbers (Dental Fresh, SpeedIn, VetriPaws), 3 have broken cost data so kept is withheld (Ice & Gold, Party Patch, Veterinary Formula), and Grunk runs on a flat 83% margin override that Cole's notes say is too high (kept $818 against a "normal day" of $8). Only Bonk, Dartee, Lucky and Yak show a real number. The hero number of the whole app does not work for most of the book.
5. **"The book" total quietly leaves brands out.** From code: it sums only brands with a kept number (v4.js:336-337) and says "across N brands". It does not name who is missing.
6. **Day check's "Advertisers online" sign cites junk.** From live data: sources for last week include a Wikipedia page for "A Night with Nick", World of Warcraft hotfixes, "2026 CFL season" and "2026 in Idaho". One summary says "Could not access real-time X/Twitter or Reddit posts". The page shows these as links (desk.js:192) and claims "A daily search of X and Reddit, reading the media buyers Cole follows first".
7. **"Right now" cries wolf.** From live data at 4:56pm Central: "Something looks off on Dartee, Dental Fresh, Grunk, Ice & Gold, Lucky, Veterinary Formula, Yak" (7 of 11). Lucky reads "Meta has spent 20% of a normal day. Delivery may be stuck: billing, a paused campaign, or Meta itself." Lucky's budgets were cut on purpose. The 28 day normal does not know about budget changes in the Change Log.
8. **"Right now" headline is a run-on.** From live data: the agency headline glues every brand's sentence together with no brand names and is cut off mid-number ("$154 vs about $7").
9. **Morning fetches data it never uses.** From code: the one-brand page awaits `ovTodayLoad` (4 API calls: briefs, reports, tests, brand overview) and never reads the result (`ov`, v4.js:96). The page waits for all of them before it paints.
10. **Stale Ready cards sit under "Today" forever.** From code: a card in Ready is never late (mywork.js:163). From live data: Cole's Today list starts with a VetriPaws card due Nov 11 and a Grunk card due Nov 16.
11. **Leak tasks land on nobody.** From code: "Make it a task" creates the task with a blank owner and no due date (leaks.js:234). My work only shows tasks owned by the person (mywork.js:154). So the task goes to Clients > Tasks and never to anyone's list.
12. **Leak owners are stale or wrong.** From live data, Dartee: Google leaks say "Cole, google buyer" (Radhesh runs Google). The site leak says "Ahsan, strategist". My work's own map says Noma runs Dartee (mywork.js:48). The push back form has a hard-coded team list (leaks.js:118).
13. **Two goals in one list.** From live data, Dartee: the Meta leaks judge against "$80 goal per sale, 2.0x ROAS". The Google leaks judge against "$47 per sale (3x ROAS)". Cole's rule is 2.5x and $47. Lucky's calls use 2.2x.
14. **Hard-coded brand names.** From code: leaks.js:412 skips "golf sock|harborline" by name. checknow.js:28 skips eight old brands by name. A paused flag exists (`cmd.brands[].paused`). Use it.
15. **Role filter is dead code.** From code: `ROLE_TABS` lists `overview`, never `morning` (index.html:3784), `applyRole` is a no-op (index.html:3789, 6529), `TAB_WHO` has no entry for morning (index.html:3774) and `whoChip` returns nothing (index.html:3779).
16. **Phone bar.** From code: the bar is Home, Ads, Ask, Clients, Store, More, patched at load to Today and Money (index.html:2402-2411, 3236). My work is not on the phone bar. The strategists asked for My work as their daily list.

### 3.5 Duplicates

- **Three to-do lists**: Morning "Needs you", "You need to do" (onboarding), My work. Plus the nudge badge, which is a fourth copy of the ad calls. Plus Clients > Tasks.
- **Ad calls in five places**: Ads > Calls, the nudge badge, Morning "Needs you", Leaks (Meta cut and trim rows are copied from the call list, account-health leaks.js:18-19), and the Slack card.
- **Yesterday's money three times**: Morning receipt, Money > Month, Money > P&L.
- **Site funnel twice**: Morning and Money > Site.
- **Revenue by channel twice**: Morning and Ads > All.
- **Day check "Right now" and Alerts** are the same engine (checknow.js) on two different rail groups.
- **Asana and Production cards**: the agency board reads overdue and stuck tasks from Asana live (`/api/command/work`). My work reads the Locus Production cards. From live data they are the same items (card 141, 396, 345, 346) shown twice with different late rules.

### 3.6 Too long. How to split

**Morning, one brand** has 9 blocks stacked: onboarding card, leak strip, needs-you, receipt + ring, 4 tiles, channel bar, funnel, calendar, footnote. Split into sub tabs:

- **Today**: what needs you, what is live now, what changed since yesterday.
- **Money**: the receipt, the month ring, the four tiles.
- **Funnel**: channel share and site funnel (or just link to Money > Site and Ads > All and delete them here).

**Leaks, one brand** opens with every leak expanded (v2.js:1026 sets `all = 1`). From live data Dartee has 26 rows, each with 5 to 7 lines of text, plus a 21 row search term table, plus status, plus lessons. Split by where the fix happens:

- **Ads** (Meta, Google, TikTok)
- **Search terms** (the negatives table, with Add all)
- **Site** (funnel, landing pages)
- **Email** (flows)
- **Lessons** (what the team taught it)

**Day check** stacks intro, Right now, verdict, 30 days, signs, brands. Split: **Right now** / **Yesterday** / **Last 30 days**.

**My work** is fine in length. It needs fewer sources of noise, not tabs.

### 3.7 Dead, half-built or unused

- **Alerts**: built, powerful, and unused. From live data: one alert exists in the whole agency (Lucky MER under 1.5). It is buried at Reports > Dashboards. The only hint is inside a "..." menu on Day check (desk.js:213).
- **Saved > Ads** on My work is a text box for a name and a link (mywork.js:190). No thumbnail, no pick from the account. From live data: Cole and Noma have zero saved items and empty Brainstorm pads.
- **5am DM**: no switch on the page. It reads "Not switched on for Cole" (mywork.js:215) with no way to turn it on. The list lives in a setting (`myworkDmPeople`).
- **Monday plan lines**: From live data: zero plan lines for Cole or Noma today. They only appear if the Monday call was saved in Locus in the last 7 days (mywork.js:121).
- **Tasks**: From live data: neither Cole nor Noma has a single Locus Task on their list. Everything is cards and Slack. Locus Tasks are not really in use, or owners are blank.
- **Phone push** for the morning line: "not built" (hero.js:112-114).
- **`hero.js` morning line block and `LeaksCard.top`**: superseded by v4 and the strip, still shipped.
- **Today's calls Slack post** (todaypost.js): off, kept as a library for the card.

### 3.8 Empty states

- A brand with no data gets "Connecting your data" plus the onboarding card (index.html:5944-5951). Good.
- Morning with no plan: "No monthly plan yet. Set the goals" (v4.js:49). Good.
- Morning with broken costs: "What was kept needs trustworthy cost data. Open the cost check" (v4.js:37). Good for the team. For a client (Ice & Gold, Party Patch) the first thing on their home page is a cost data error. From code a client can open the cost check: `costs` is not in `AGENCY_TABS` (index.html:5386) and `GET /api/costs` is on the client rules (brandguard.js:226). Not tested with a client session.
- My work empty: "Nothing for today." Good.
- Day check with no reading: "Not enough Meta data yet." Fine.
- Leaks when a read fails on the strip: the strip just vanishes (leaks.js:347-348). The page then looks like there are no leaks.

### 3.9 My work quality (from live data)

- **Cole: 21 for today, 11 from Slack.** The Slack items include "Cc: @Cole", "All approved @Cole", "You were tagged", three "Changes last week" status posts from Radhesh, and a week-old ideas post. Only 2 of the 11 are real asks (Noma: "the folder you shared has no assets", and William's broken inspiration links with Cole on cc). The other 9 are FYIs. A tag is not a task.
- **Noma: 3 for today, all Slack.** A Teams meeting link, a compliment from Cole ("THIS is strategy... Great work") and an FYI that her cards are done. Her 5am DM this morning listed those three as her work.
- A Slack item is only cleared when the person replies in a thread after it, or ticks it (mywork.js:176). A top-level tag with an emoji reaction stays for 7 days.
- Not on the list: client Requests waiting on us, reports and briefs to send, ad calls for the buyer, calendar dates with open steps, onboarding steps, reviews waiting (creator approvals), Asana tasks that are not cards.

---

## 4) Data we have but do not show, and work still done outside Locus

### Data Locus already has that is not on Today or My work

1. **What is live in the ad account right now.** Locus has `meta_live` and the campaign tables. Today shows none of it: no active campaigns, budgets, ad counts, or what turns on next (the Nov 26 and Nov 30 switch lists live only in Cole's notes). This is Cole's top ask.
2. **What we changed yesterday.** The Change Log and Ads > Updates exist. Morning has no "what changed" block. From live data the leaks call already loads the last 21 days of changes and hides them in `context.changes`.
3. **The Slack morning card's list.** From live data, Dartee today: "VIP sign-up at $1.24 a lead, over the $0.75 limit", "396 Cyber Monday statics 3 days late", "Chase the client: new B-roll, 21 days", "Write this week's plan". That is the real "what needs you today" and it only exists in Slack (morningcard.js `buildCard`). The in-app "Needs you" has three slots (v4.js:59-69).
4. **Tracking gaps.** From live data: `/api/hub/today` carries a banner "Tracking gap on Lucky Golf: Meta counts 27 sales, Triple Whale 8. No cuts until tracking is fixed." Morning does not show it.
5. **Outages today.** From live data: Shopify Checkout had two outages today (17:55 to 18:15 and 18:25 to 18:50 UTC) and Google Ad Manager is degraded. Only visible inside Day check > Right now.
6. **Today so far.** Revenue, orders, spend, MER by this hour against normal (checknow.js). Morning shows yesterday only. During Black Friday week the live number is the one that matters.
7. **Creative fatigue and look-alike ads.** From live data (`/api/hub/command`): "Lucky: CTR down 28%, frequency up 71%", "Ice & Gold: 36 ads in 11 ad sets look alike". Shown as a one-line reason on the agency board only, not on the brand's own Morning.
8. **Days since the last new ad** (`cadence`). Agency board only.
9. **Asana overdue and stuck** per brand (`/api/command/work`). Agency board chips only, as a count.
10. **Pending new clients** (`pending` in `/api/command/work`: Veterinary Formula, first invoice and agreement left). Not shown on the board. A "Setting up" card for it exists in command.js:180-183, but that screen only draws in the old shell (v2.js:1125), which the v4 redirect skips.
11. **AI spend on the leak finder** (`aiSpend:leaks:<month>`, leakctx.js:30). Not shown anywhere.
12. **GA4 capture rate.** From live data: GA4 sees 32% of Dartee's Shopify orders. That is a tracking problem worth a line on Morning. It is buried in the leaks context.
13. **Client Requests, reports to send, briefs to send.** Counted on the agency board (v4.js:340-343). Not on the brand's Morning, not on My work.

### Still done outside Locus (in this area)

| Where | What |
|---|---|
| **Ads Manager** | Seeing what is live. Building campaigns. Setting start and end times (Locus has no end-time write). Partnership ads. Budget changes by hand do not move the Past buyers caps. |
| **Klaviyo** | Every email leak fix: switch a flow back on, build a welcome flow. Leaks can only say "worth switching on". Creating the private API key. |
| **Shopify Partners** | Sending the collaborator request (todo.js:38). Then "I sent it" in Locus. |
| **Google Ads** | Sending the manager request. From live data: Locus cannot send it ("DEVELOPER_TOKEN_NOT_APPROVED", explorer access only) for Yak and Veterinary Formula. Budget and bid fixes on Google leaks. |
| **Clarity** | Making the API token, then pasting it (3 brands waiting, from live data). |
| **Slack** | Reading the morning card. Answering every tag (My work only links out). Client updates. The Monday plan thread. |
| **Asana** | Still the source for overdue and stuck on the agency board. Onboarding tasks from June still show as "stuck 149 days". |
| **Frame** | Not touched by this area. A card "in review" on My work opens the Locus card, not the Frame link. |
| **Sheets** | None found in this area. |

---

## 5) Recommendations

Size: S = under a day, M = a few days, L = a week or more.

### Rename

| # | Change | Why | Size |
|---|---|---|---|
| R1 | Rail "Today" becomes **Home**. "Morning" becomes **Overview** (agency) or **Home** (brand) | Morning is a time, not a job. Nothing under Today is about today | S |
| R2 | "Day check" becomes **Market check** with the sub line "Was it a bad day on Meta for everyone?" | The name says nothing | S |
| R3 | The brand reason "Bad day yesterday" becomes **"Off its normal yesterday"** and links to Home, not Market check | Two "bad day" meanings give opposite answers | S |
| R4 | "The book, yesterday" becomes **"All brands, yesterday"** | Plain English | S |
| R5 | "Open calls", "Call it", "tests to call" become **"Open ad decisions"**, "Decide", "tests to decide" | Calls reads like a meeting, and the Client call button sits beside it | S |
| R6 | "You need to do" becomes **"Setup left for this brand"** | It is onboarding, not the day's work | S |
| R7 | "Kept $-442" becomes **"lost $442"** in the line, the DM and the card | Reads like a typo, goes to Slack every morning | S |

### Fix

| # | Change | Why | Size |
|---|---|---|---|
| F1 | Show the purpose line under every page title again. Add one for Home and Month | lx.css:37 hides it. This is Cole's exact complaint | S |
| F2 | Leak strip: stop summing. Say "27 leaks, biggest about $3.3K a month" and count only "Worth doing" leaks in the lead | "$73K a month" on a $55K brand kills trust | S |
| F3 | Cap or relabel benchmark guesses. A missing flow priced from a benchmark should read "could be worth up to" and never rank above measured money | One guess is 72% of the total | S |
| F4 | Make "N things to change" one rule. The morning line, the queue and the nudge must count the same rows | Lucky says "Nothing to change" and "2 to change" at once | S |
| F5 | Remove the unused `ovTodayLoad` wait on the brand page | Four wasted calls before first paint | S |
| F6 | Day check and My work must follow the brand picker | A picker that does nothing reads as broken | S |
| F7 | Drop or fix the "Advertisers online" sign. Only keep sources from a short allow list | It cites Wikipedia and game patch notes | M |
| F8 | "Right now" should read the Change Log. A budget cut we made is not "delivery may be stuck" | 7 of 11 brands flagged today | M |
| F9 | "Make it a task" should set the owner from the leak's owner and a due date | Today it lands on nobody's list | S |
| F10 | One owner map for brand roles (strategist, Meta buyer, Google buyer, email). Edit it in Brand settings. Use it in Leaks, My work, the card and the call screen | Three maps disagree now | M |
| F11 | Name the brands left out of the all-brands kept total | "Across 5 brands" hides 6 | S |
| F12 | Replace hard-coded brand names with the paused flag. Add an "onboarding, hands off" state | Dental Fresh and Veterinary Formula should not raise alarms | S |
| F13 | Fix stale copy: "Read the river", "Make the change in Ads Manager", "on Overview" in Slack, `?open=overview` links | Points at things that are gone | S |

### Client view

| # | Change | Why | Size |
|---|---|---|---|
| C1 | Client Home: replace "Needs you: ad sets to change" with **"What we did this week"** (from Ads > Updates) and **"What we need from you"** (open Requests) | A client does not make ad calls. This is what WelLTV-style client homes do | M |
| C2 | Decide if a client may add Google negatives, push back, and settle "team vs Locus". If not, hide the buttons and close the routes | Today all are open to a client | S |
| C3 | Hide owner names, "about 6 cents", "What the team taught it" and the two dead Day check buttons from clients | Internal workings on a client page | S |
| C4 | When costs are broken, a client sees sales and ads share, not a cost data error | Ice & Gold and Party Patch open on an error | S |
| C5 | Decide if a client may pause ads and change budgets from the nudge badge. If not, hide the badge for clients and take `POST /api/meta/write` off the client rules | From code it is allowed today, on purpose | S |

### Merge

| # | Change | Why | Size |
|---|---|---|---|
| M1 | **One to-do list.** Fold Morning "Needs you", "You need to do", the nudge stack and My work into one list model with a filter: Mine / This brand / Everyone | Four lists today | L |
| M2 | **Put the Slack morning card in the app.** The card's lanes (Media buying, Creative, Client) become the top block of Home for the team | It is the best "today" list Locus makes and it only lives in Slack | M |
| M3 | Move the Meta cut and trim rows out of Leaks. Leaks links to Ads > Calls with a count | Same rows in five places | S |
| M4 | Move "Right now" and Alerts together under Market check, and add "Make this an alert" on each sign | One engine, two homes, one alert in use | M |
| M5 | Agency board: read cards from Locus Production only, not Asana, once the cards are trusted | Same cards counted twice with different late rules | M |

### Split

| # | Change | Why | Size |
|---|---|---|---|
| S1 | Home (brand) into sub tabs **Today / Money / Funnel** | Nine stacked blocks | M |
| S2 | Leaks into sub tabs **Ads / Search terms / Site / Email / Lessons**, collapsed rows, top 3 open | 27 expanded rows on Dartee | M |
| S3 | Market check into **Right now / Yesterday / Last 30 days** | Six stacked cards | S |

### Remove

| # | Change | Why | Size |
|---|---|---|---|
| X1 | Site funnel and "Where revenue came from" on Home. Link to Money > Site and Ads > All | Duplicates | S |
| X2 | Dead role code: `ROLE_TABS`, `applyRole`, `TAB_WHO`, `whoChip` | No-ops since October | S |
| X3 | `LeaksCard.top` and the old hero morning block if nothing calls them | Superseded | S |
| X4 | Saved > Ads as a text box. Replace with "Save" buttons on ad cards elsewhere, or drop it | Nobody uses it | S |

### Build new

| # | Change | Why | Size |
|---|---|---|---|
| B1 | **"Live now" block on Home.** Per brand: active campaigns, daily budget, active ad count, what switches on next and when. Agency view: one row per brand | Cole's top ask. Locus has `meta_live` | L |
| B2 | **"What changed" block on Home.** Yesterday's writes from the Change Log, who made them, with Undo | "Say who made a change" is a standing rule | M |
| B3 | **Role homes, one rail.** Home opens on a top block by role: owner = brand board + waiting on me; strategist = my cards, reviews, client asks; buyer = decisions, live now, tracking gaps; client = money, what we did, what we need | One page cannot serve four people | L |
| B4 | **Slack asks, not Slack tags.** Only list a tag when it holds a question or a request. "Cc", "approved", "great work" and bare links drop out. Add "Not an ask" to teach it | 11 of Cole's 21 items and all 3 of Noma's are noise | M |
| B5 | **My work sources**: add client Requests waiting on us, reports and briefs to send, reviews waiting, calendar steps due, onboarding steps | These are real work and not on the list | M |
| B6 | **Today so far** tile on Home during season weeks (revenue, spend, MER by this hour) | Yesterday is too slow for Black Friday week | M |
| B7 | **Tracking and outage banner** on Home: tracking gap, GA4 capture, platform outage today | All three exist in the data and are hidden | S |
| B8 | **5am DM switch** on My work, per person | The page shows the DM and cannot turn it on | S |
| B9 | **My work on the phone bar** for the team | The strategists asked for it as their daily list | S |
| B10 | **Email fixes from Leaks.** "Switch this flow back on" through the Klaviyo connection, with a confirm, like Add negative | Every email leak ends in "go do it in Klaviyo" | L |

### Suggested order

1. F1, F2, F3, F4, R7, F13 (trust and clarity, all small).
2. C2, C3, C5 (client safety).
3. M2 + B1 + B2 (make Home the page Cole wants).
4. B4 + B5 + F9 + F10 (make My work true).
5. S1, S2, S3, then M1 and B3.

---

## Not verified

- How the pages look on screen. This audit read code and API answers, not a browser.
- What a real client login sees. The client rules were read in brandguard.js, not tested with a client session.
- A client pausing an ad from the nudge badge and opening the cost check: both are allowed from code (see Verification), neither was tried with a client session.
- Whether the "VIP sign-up" lead campaign on today's Dartee card is still spending.
- Which goal is right where two disagree (Dartee $80 vs $47, Lucky 2.2x vs 2.5x).

---

## Verification

Second pass, 2026-11-23, about 5pm Central. Read-only. Every claim was re-read in the code. Live claims were re-pulled through the Locus read tools as Cole (`/api/hub/kept`, `/api/hub/today` for Lucky, `/api/alerts`, `/api/leaks` for Dartee, `/api/hub/command`, `/api/command/work`, `/api/mywork`, `/api/daycheck/now`, `/api/metaday`). Wrong statements above were fixed in place. Nothing was run in a browser and no client login was used.

### Section 2, wrong view

| # | Claim | Verdict | Note |
|---|---|---|---|
| 1 | Day check shows every brand with one brand picked | CONFIRMED, with one fix | From code: `/api/metaday?days=30` takes no brand, "agency" = more than one account on the login (desk.js:172, 177). From live data: 9 brands in the table. Fix: the "Right now" card does follow the picker |
| 2 | My work ignores the brand picker | CONFIRMED | From code: `/api/mywork` sends only `who` (profit mywork.js:227). The server takes no brand |
| 3 | Client sees "Needs you: N ad sets to change. Open calls" | CONFIRMED from code | No client check in `queueItems` or the render (v4.js:59-76, 133-135). `/api/hub/today` is on the client rules |
| 4 | Client can add Google negatives from Leaks | CONFIRMED from code | brandguard.js:322-323, buttons not gated (leaks.js:94-97), header comment says it is on purpose (worker leaks.js:36-39) |
| 5 | Client can push back, settle "team vs Locus", remove a lesson | CONFIRMED from code | brandguard.js:326-328. Delete is scoped to the client's own brand (worker leaks.js:511) |
| 6 | Client reads internal cost talk and owner names | CONFIRMED, wording fixed | "About 6 cents" only before the first check. After it, the real cost shows |
| 7 | Two Day check buttons do nothing for a client | CONFIRMED from code | brandguard.js:235 strips `fresh` and `web`. Buttons drawn for all (desk.js:213) |
| 8 | Nudge badge not gated. Can a client pause an ad? | Was UNVERIFIED, now CONFIRMED from code | `POST /api/meta/write` and `/api/meta/undo` are client rules in both workers. By design |
| 9 | Board flags Dental Fresh and Veterinary Formula | PARTLY WRONG, fixed | The warning exists for both in the data. On the board only Veterinary Formula is a full row. Dental Fresh should fall to the "Not on Triple Whale yet" line |

### Section 3 and 4, problems and hidden data

| Claim | Verdict | Note |
|---|---|---|
| Morning has no purpose line | CONFIRMED | `TAB_PURPOSE` has no `morning` or `month` key (index.html:3648 on) |
| Every purpose line is hidden | CONFIRMED | lx.css:37 hides it, v2.js:1004 strips it, it only lives in the "..." menu (index.html:3829). The comment at 3642 still says "permanently under the heading" |
| Stale help copy ("Read the river", "Make the change in Ads Manager") | CONFIRMED | index.html:3278, 3281. Also in the guide list at 6482 |
| Slack says "on Overview" and links `?open=overview` | CONFIRMED from code | morningcard.js:288, morning.js:36-37. The link still works because of the redirect (index.html:5803). It is stale wording, not a dead link |
| 3.4.1 Leak strip sums | CONFIRMED | Numbers updated: 21 priced, $73,061 |
| 3.4.2 "Check first" counts as lost | CONFIRMED in code, numbers WRONG and fixed | 16 of 26 are email. 5 Early Bird flows, not 8 |
| 3.4.3 Lucky "Nothing to change" and "2 to change" | CONFIRMED from live data | Kept line has `to_change: 0`. `/api/hub/today` has 2 `mixed` rows. The queue counts `mixed` (v4.js:60) |
| 3.4.4 Kept works on 4 of 11 brands | CONFIRMED from live data | No numbers: Dental Fresh, SpeedIn, VetriPaws. Broken costs: Ice & Gold, Party Patch, Veterinary Formula. Grunk on a flat 83% margin, "normal" $8 |
| 3.4.5 Book total leaves brands out | CONFIRMED | v4.js:333-340 |
| 3.4.6 Chatter sign cites junk | CONFIRMED from live data | Nov 16: Wikipedia "A Night with Nick", WoW hotfixes, "2026 CFL season". Nov 18: "2026 in Idaho", "RAF 11". Nov 16 summary: "Could not access real-time X/Twitter or Reddit posts" |
| 3.4.7 "Right now" cries wolf | CONFIRMED from live data | 7 of 11 flagged. Lucky "20% of a normal day... Delivery may be stuck" |
| 3.4.8 Run-on headline | CONFIRMED from live data | Cut mid-number at "$154 vs about $7" |
| 3.4.9 Morning awaits `ovTodayLoad` and never uses it | CONFIRMED | v4.js:91-98. `ov` is never read on the one-brand page. The Agency board does use it (v4.js:339) |
| 3.4.10 Ready cards sit under Today | CONFIRMED | worker mywork.js:163-165. Live: card 141 due Nov 11, card 396 due Nov 16, both first on Cole's Today |
| 3.4.11 Leak tasks land on nobody | CONFIRMED | `owner: ''`, `due: ''` (leaks.js:234). My work needs an owner match (worker mywork.js:154) |
| 3.4.12 Leak owners stale | CONFIRMED from live data | "Cole, google buyer" on every Google leak, "Ahsan, strategist (site)" on Dartee. Owners come from a third roster (calendar.js `teamOf`, worker leaks.js:252) |
| 3.4.13 Two goals in one list | CONFIRMED from live data | Dartee Meta leaks "$80 goal, 2.0x". Google leaks "$47 per sale (3x ROAS)". Lucky calls use 2.2x |
| 3.4.14 Hard-coded brand names | CONFIRMED | leaks.js:412, checknow.js:28 |
| 3.4.15 Role filter is dead code | CONFIRMED | index.html:3774-3789, 6529 |
| 3.4.16 My work not on the phone bar | CONFIRMED | index.html:2402-2411, 3236. "The strategists asked for it" is UNVERIFIED |
| 3.5 Duplicates | CONFIRMED where checked | alerts.js imports checknow.js (alerts.js:24). Leaks Meta rows come from the call list (worker leaks.js:17-18). Cards 141, 396, 345, 346 are in both `/api/command/work` and `/api/mywork` |
| 3.7 One alert in the agency | CONFIRMED from live data | Lucky MER under 1.5, made Oct 21, last fired Nov 19 |
| 3.7 5am DM has no switch | CONFIRMED, and worse | No screen anywhere reads or writes `myworkDmPeople` or `myworkDm` (no match in profit/) |
| 3.7 Cole has zero saved items and an empty pad | CONFIRMED from live data | Noma's list and DM were not re-pulled: UNVERIFIED |
| 3.7 No Locus Tasks on Cole's list | CONFIRMED from live data | All 23 items are cards or Slack |
| 3.7 `LeaksCard.top` and the hero block are superseded | CONFIRMED | `top` is only a fallback (v2.js:1011). `LxHero.mount` is only called by the old shell (v2.js:1123) |
| 3.9 Cole 21 today, 11 from Slack | CONFIRMED from live data | "None are asks" was WRONG: 2 are asks. Fixed |
| 3.9 Noma's 3 Slack items | UNVERIFIED | Not re-pulled |
| 4.4 Tracking gap banner hidden | CONFIRMED | Live banner "Meta counts 27 sales, Triple Whale 8". v4.js and nudge.js never read `banners` |
| 4.5 Outages today | CONFIRMED from live data | Shopify Checkout 17:55 to 18:15 and 18:25 to 18:50 UTC. Google Ad Manager degraded |
| 4.7 to 4.10 fatigue, cadence, Asana, pending | CONFIRMED from live data | Lucky "CTR down 28%, frequency up 71%". Ice & Gold "36 ads in 11 ad sets". VetriPaws onboarding "stuck 149 days" |
| 4.12 GA4 sees 32% of Dartee orders | CONFIRMED from live data | 121 of 380, 31.8% |
| "Still outside Locus" table | Mostly UNVERIFIED | The Google "DEVELOPER_TOKEN_NOT_APPROVED" and "3 brands waiting on Clarity" lines were not re-pulled |

### Did not hold up, or needs care

- The report says the client Morning has a welcome card at index.html:5950. That line is the no-data state. The normal path is index.html:5956. Same card, right idea.
- "Dartee sells roughly $55K a month" was not re-pulled. Treat as UNVERIFIED.
- The AI check on Dartee's leaks ran at 22:58 UTC today and cost 10 cents (`ai_check.usd: 0.1029`). The button says "about 6 cents". A plain GET does not run it (worker leaks.js:243, 506 need `ai=1`), so a person or a tool asked for it today. This pass did not.

---

## Missed

Things in this area the first pass did not list.

### Pages, cards and doors

1. **The whole Command Center is orphaned.** From code: command.js still builds an Agency screen with an AI read of every brand, a "Setting up" card for new clients and "alerts fired" (command.js:180-223). It is only drawn by the old Overview (v2.js:1125). v4 sends `overview` to `morning` (index.html:5803), so nobody sees it unless they open `?v4=0`. The v4 board borrows only its scoring. This is the closest thing Locus has to the owner home Cole is asking for.
2. **The old "Needs you today" strip** (desk.js:1484-1492) is still shipped for the old Home. Dead under v4.
3. **Morning already has a Tour and a Help page** inside the "..." menu (index.html:4969, 5095), and a ready one-line purpose in the help brief (`answers`, index.html:3278: "What yesterday actually kept after every cost, where the month stands against the plan, and the few things that need you today"). F1 can reuse that line as is.
4. **Leak strips sit on six other pages too**: Google, Search terms, Meta, TikTok, Site, Email (v2.js:1010-1011, leaks.js:340). Each has its own "is leaking about $X a month" sum. So the summing bug is on seven pages, not one.
5. **Ask chips**: Day check has four suggested questions (index.html:6225). Morning, Leaks and My work have none.
6. **Morning card switch and preview** live in Agency settings (index.html:12897-12910, `/api/morning-card/preview`). The card can be read in the app today, one brand at a time, in a settings box. That is the seed for M2.
7. **Day check verdict box fails silently.** From code: if `/api/daycheck` errors or returns no headline, the box draws nothing (desk.js:269-271). No "could not read" line.
8. **Day check calls an AI route on every open** of the latest day (`POST /api/daycheck`, desk.js:200, 269). For a client it is capped at 2 cents a call (brandguard.js:236). Whether the answer is cached was not checked: UNVERIFIED.

### Counting and number bugs

9. **Three different "to change" counts, not two.** The morning line uses the server count (profit hub.js:760). The brand queue counts cut, scale, trim, refresh, fix and mixed (v4.js:60). The Agency board chip counts cut, scale, trim, refresh only, with fix as its own chip and mixed left out (v4.js:338). F4 has three places to fix.
10. **Four goals for one brand.** From live data, Dartee: `/api/hub/command` judges on a $47 cost per sale. The Meta leaks and calls use $80 and 2.0x. The Google leaks use $47 "at 3x". Cole's rule is $47 at 2.5x. Grunk shows $38 in command, Cole set $24. Lucky shows $64 in command and $129 (2.2x) in calls.
11. **"Right now" names brands with good news as "off".** From live data: Grunk (revenue 425% of normal) and Ice & Gold (505%) are in the "Something looks off" list. The headline lists every brand with any sign, good ones too.
12. **Yak "Right now" has no ad spend.** From live data: `spend: 0`, `mer: null` while Meta spent $110 today. The all-platform spend is not coming through for Yak.
13. **Yak kept has no shipping cost** in yesterday's receipt (ads, product and fees only). Kept $291 may be high. UNVERIFIED whether Yak's shipping is truly zero.
14. **Market says normal while the brand says very bad, on a second brand.** From live data: Party Patch carries "4 bad days in the last 7" and links to Day check, which says "Normal day on Meta". Same clash as the Dartee one.
15. **Synergy brands feed the market sign.** From live data: the "Our brands" sign counts 9 brands, Dental Fresh and Veterinary Formula included.
16. **The Agency board rows never say "lost".** From code: a negative kept in a brand row prints as a red minus number (v4.js:346). Only the top total says "Lost".

### My work

17. **Slack reads internal channels only.** From code: `side = 'internal'` (worker mywork.js:113). A client asking Cole something in a client channel, or a DM, never reaches My work.
18. **`p_mywork_saved` has a `thumb` column** (worker mywork.js:277) that the page never writes or shows. Built for ad thumbnails, never wired.
19. **The DM preview shows for Cole though his DM is off.** From live data: `dm.on: false` with a full DM text. The card says "Not switched on for Cole" above a message that looks sent.
20. **Late work with no owner is on nobody's list.** From live data: Dartee 395 and 396 are overdue in Asana with no owner. My work only lists items whose owner or assignee matches the person (worker mywork.js:154, 162).
21. **Cards due tomorrow count as Today** (worker mywork.js:165). Cole's "21 for today" holds 8 VetriPaws cards due Nov 24. The big number overstates today.

### Routes, settings and tables with no screen

| Route or table | What it is | Where it shows |
|---|---|---|
| `GET /api/leaks/lessons` | The lessons list on its own | No caller in profit/. Lessons ride inside `/api/leaks` |
| `GET /api/hub/moved` | What moved yesterday, per brand | Only the nudge stack. Not on Morning |
| `/api/hub/today` `banners` | Tracking gap and other banners | Not on Morning or the nudge. Ads > Calls not checked here |
| `/api/hub/command` `cadence`, `fatigue`, `similar`, `market` | Days since last ad, fatigue, look-alikes, market verdict | One-line reasons on the Agency board. Never on a brand's own Morning |
| `/api/command/work` `alerts`, `pending` | Alerts that fired, new clients being set up | Old Command Center only |
| `settings.myworkDmPeople`, `settings.myworkDm` | Who gets the 5am DM, and the off switch | No screen |
| `settings.morningHour` | Hour of the morning line DM (default 7, morning.js:63) | No screen found: UNVERIFIED |
| `aiSpend:leaks:<month>` | Monthly AI bill for the leak finder | No screen |
| `p_mywork_done` | Ticked Slack asks and plan lines, kept 60 days | Used by My work only. Never shown as "what got done" |

### Extra recommendations from this pass

| # | Change | Why | Size |
|---|---|---|---|
| V1 | Bring the Command Center's "Setting up" and "alerts fired" cards onto the v4 Agency board, or delete the dead half of command.js | Built, hidden by a redirect | S |
| V2 | One goal per brand, read from one place by calls, leaks, command and the kept line | Four numbers for Dartee today | M |
| V3 | "Right now": list only brands with a bad sign, name the brand before each sentence, drop brands marked hands off | Good news is flagged as "off" | S |
| V4 | My work: read client channels too, and give Cole a "Nobody owns this" group for late cards and tasks with no owner | Unowned late work is invisible | M |
| V5 | Count "Today" as due today or earlier. Move due tomorrow to "This week" | 21 reads as a wall | S |
| V6 | Change the label "about 6 cents" to the real last cost, or drop the number | It cost 10 cents today | S |
