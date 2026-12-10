# Locus audit: Creators (Ads > Trybe, creator link, creator sets, reviews)

Date: 2026-11-23. Read-only. Nothing was changed, sent or deployed.

How to read this: "from code" = I read it in the repo. "from live data" = I pulled it from the Locus API today as Cole (owner). UNVERIFIED = I could not confirm it (mostly anything that needs a real client login or a click in the browser).

Files read:
- `profit/trybe.js` (879 lines, the Ads > Trybe page)
- `profit/amb.js` (2,403 lines, the creator link editor, page id `amb`, shown as "Briefs")
- `profit/worker/src/amb.js`, `profit/worker/src/discord.js` (creator link + Discord back end)
- `account-health/worker/src/trybe.js` (1,606 lines), `creatorengine.js` (394 lines), `lucky.js` routes
- `profit/index.html` nav (NAV4 line 5294, TRYBE_JOBS 5473, tabInView 5419, clientTabOk 5391, TAB_PURPOSE 3663/3685)
- `profit/review-ui.js`, `profit/review.html`, `profit/reviews/` (see finding P1: these are NOT creator reviews)
- `profit/callscreen.js` (creator call + Monday team call Trybe block)
- `angles/` (the public creator hub), `~/.claude/skills/trybe/SKILL.md` (the weekly /trybe review Claude runs)

---

## 0. The short version

1. The creator program is the most "inside Locus" area in the agency already. Review, launch queue, results, follow ups, recuts, Discord, the brief and the weekly routine all have a screen.
2. It is also the most crowded tab. One tab called "Trybe" holds 10 sub views for a brand, 2 for Agency view, 5 different ones for Lucky, and a second page (Briefs) with 5 more screens and 2 hidden ones. That is 24 screens behind one word.
3. The work that matters most is not getting done even though Locus shows it. From live data today: 53 approved videos have no ad (40 of them over 3 days, the oldest 53 days on Dartee), 14 videos wait for review on Trybe brands plus 11 on Lucky, 2 VIP moves wait for a yes (one since Nov 21), and Party Patch has 44 videos "launched, no spend".
4. Five steps still have no button in Locus and run through Claude in Chrome or by hand: building the ad (Trybe Build Ads), Trybe chat and DMs, samples, creator applications and invites, and moving a creator to VIP pay.
5. A client login can open the creator link editor (Briefs) with every setting. CORRECTED after verification: this is not an accident. The server allowlist (brandguard.js CLIENT_RULES, lines 414 to 431, both copies) names every creator link write for a client on purpose, under the Oct 10 "brand edition" rule (a client gets everything for its own brand). So it is a decision to revisit, not a leak. The screen itself has no client wording and shows "Staff only" money lines to the client. UNVERIFIED in a real client login.

---

## 1. Inventory

### 1a. Ads > Trybe, one brand picked (team). `profit/trybe.js`

Page head: "Trybe: <brand>" with the purpose line from TAB_PURPOSE (index.html:3663): "Every approved creator video gets a fair test: what never ran, what is live on Triple Whale sales, and which creators to rebook." Top right: **Update** (sync now) and **Launch in Trybe** (opens the Trybe portal in a new tab). trybe.js:181.

| # | Screen | What it shows | Data | Who | What you can do |
|---|---|---|---|---|---|
| 1 | Top tiles (trybe.js:188) | Not launched, Launched no spend, Share of Meta spend, Creator CPA vs account CPA, Live videos, Ask for more | `/api/trybe?act=` (D1 tables p_trybe_sub, p_trybe_ad, p_trybe_creator; spend = Meta ad_daily; sales = Triple Whale tw_ad_attr) | Team (client sees 3 of 6) | Read only |
| 2 | **Review** (204) | Videos waiting in Trybe, oldest first, thumbnail, creator, product, first line | Live from Trybe API `/submissions?status=pending` | Strategists | Watch, Approve (pays the creator), Changes (note required), Reject. Logged in the Change Log |
| 3 | **Queue** (494) | Approved videos that never delivered. States: Not launched, Launched no spend, Scheduled, In Meta review, Rejected, Off | p_trybe_sub + live Meta read of ads named `trybe=<id>` | Media buyer | Search, filter, sort, watch. NO launch button: the hint says "Launch it in Trybe (Ads, Build Ads)" |
| 4 | **Live** (511) | Every creator video whose ads spent in 30 days: spend, sales, CPA, ROAS, On/Off, ad set | Meta spend + Triple Whale | Buyer, client | Search, filter (On/Off/All), sort, watch. No scale or cut here ("made on Ads, Calls") |
| 5 | **Creators** (529) | One row per creator with live videos: videos, spend, sales, CPA, ROAS, revenue, last video, "Ask for more" pill | Same | Buyer, creator manager, client | Sort, filter, open the creator popup |
| 6 | **Follow up** (775) | Three lists: Sold then went quiet, Quiet no sale, Sample no video. A drafted message per creator | `/api/trybe/followups` (Trybe API + TW) | Creator manager | Edit the draft, Copy, Open Trybe Chat, "Have Claude send it" (queues a Chrome job), Sent (hides 14 days) |
| 7 | **Recuts** (737) | Last 30 days' best selling creator videos, a suggested test each (hook, hold, click vs brand average) | `/api/trybe/recut-picks` | Strategist | Tick up to 10, change the test, note for Ravo, "Add to the pipeline" (makes Pipeline cards + one Slack line) |
| 8 | **Creator sets** (271) | The creator graduate engine: Off / Suggest, campaign id, pool ad set id, start budget, max live, demote days, today's suggestions, "build in Trybe" list, DM and Discord drafts, the sets table | `/api/creator-engine` (creatorengine.js, reads Meta live, writes nothing) | Cole | Save settings, Plan now, Copy a draft. No Yes/No: approval happens in the /trybe chat review |
| 9 | **Discord** (446) | Server name, members, online; Waiting on an answer; messages per channel 7 days; next Monday and Friday posts; "Post as <mascot>" box | profit worker `/api/amb/discord/recap` | Creator manager | Answer (opens Discord), post as the mascot to 5 fixed channels |
| 9b | Discord > **Members** card (371) | Join link, Joined of roster, VIP count, Daily check On/Off, "Get creators talking" switch, VIP bar, last check list, who is in | `/api/trybe/discord-members` | Cole | Copy join link, switches, save VIP bar, dry check, "Welcome the N already here" |
| 10 | **Briefs** | Not a view. The button leaves Trybe and opens page `amb` (see 1d) | | | |
| 11 | **Rules** (544) | A free text box of the team's rules for creator ads, plus "Change the key" | settings `trybeRules:<act>` | Team | Edit, save |
| 12 | Connect card (551) | Shown when the brand has no Trybe key | | Team | Paste the Trybe API key |
| P1 | Video popup (824) | The video, the transcript, a "Recut this video" box | `/api/trybe/video` (20 minute signed link) | All | Watch, add one recut card |
| P2 | Creator popup (835) | Spend, sales, CPA, ROAS, revenue, "Paid by Trybe", live videos, not run yet, "Message them in Trybe" | In page data | All (client sees less) | Watch, open Trybe |

### 1b. Ads > Trybe, Agency view. `trybe.js:558 paintAll`

| Screen | What it shows | Data | What you can do |
|---|---|---|---|
| **This week** (647, the default) | "Today": 5 daily jobs with live counts per brand (review, Discord, samples, invites, launch) and a role pill; "Also today"; the week grid Mon to Fri; Invite rules (6 rules + Open Discovery buttons); Who does what | `/api/trybe/week` + hard coded WEEK, DAILY, ROLES, INVITE in trybe.js:587-625 | Click a brand count to jump to that brand |
| **Jobs for Claude** card (628) | Things with no API: VIP program moves, Trybe chat sends, group posts, Build Ads. Needs your yes / Up next / Done lately | `/api/trybe/jobs` (table p_claude_job) | Yes / No. A scheduled Claude run on Cole's computer does it in Chrome |
| **Scorecard and queue** | Creator scorecard: one card per program, 7 or 30 days, Triple Whale or Meta switch, cost per sale vs goal, videos in > approved > launched > sold, waiting, active creators, Discord. Then "Launch queue" cards per brand, Not connected list, Slack lines On/Off | `/api/trybe/scorecard`, `/api/trybe?act=all` | Open a brand, turn Slack lines on or off |

### 1c. Ads > Trybe, Lucky picked. `trybe.js:307 paintLucky`

Lucky is not on Trybe. It has its own app (creators.luckygolf.com). Locus shows a different set of 5 views, read live from that app (`/api/lucky/*`):

| View | Shows | Do |
|---|---|---|
| Review | Videos waiting, level pill, Watch link | Approve / Changes / Reject in the Lucky app |
| This week | The campaigns and the idea board | Read only ("Change the board in the Lucky app") |
| Creators | Name, level, uploaded, approved, ad sales 30d, last video | Read only |
| Creator sets | Same engine screen as 1a #8 | Same |
| Discord | Lucky Clubhouse: waiting on an answer, messages per channel, "Post an announcement" (app push + optional Discord) | Post to every Lucky creator (confirm box) |

No Queue, Live, Follow up, Recuts, Rules or Briefs for Lucky.

### 1d. Briefs = the creator link editor. Page id `amb`, `profit/amb.js`

Head says "Creator link". Crumb says "Ads / Trybe / Briefs". Top bar on every screen: brand link address, Live switch, Copy link, Open as a creator. amb.js:518.

| Screen | What it edits | What you can do |
|---|---|---|
| Setup card (378) | Shown when the brand has no link yet | Pick the address, "Set up the creator link" |
| **Home** (paintWeek, 736) | The hub's Home tab: The offer, What is selling right now, Weekly call + recordings + Discord invite, Videos to film this week (Mon to Fri), A first line that sold, What creators earn, The 4 rules, 3 Deal blocks (about 14 fields each) | One Save button at the bottom |
| Home > **Creator Discord** card (paintDiscord, 805) | Bot token (first time), pick the server, Core and VIP pay words, Build the server, The look (mascot, avatar, emoji, colour, server picture) | Build / check the server, apply the look |
| **Video ideas** (paintAngles, 1118) | The verdict line, 4 tiles, staff-only money line, What to change, past winners not tagged, filters, lanes with idea rows. A row opens the idea editor drawer (1491): steps, openers, proof, tagged ads | Add / edit / reorder ideas and lanes, mark Hot, tag ads |
| **Example videos** (paintVideos, 574) | The board as creators see it | Add videos (our ads, upload, Atria ad), caption, category, order, remove |
| **Product and rules** (paintChecklist, 858) | Product features, names, never do, extra clips, how to label, last check, 3 rule lists | Save |
| **Settings** (paintSettings, 919) | The link (name, address, TRYBE campaign link, button text), the look, how the board fills, categories, the PDF for TRYBE, More | Save, download PDF |
| Settings > More > **Idea briefs** | Same as Video ideas | |
| Settings > More > **Full rules and every other text field** (paintLink, 1884) | Long rules, intro, PDF words, opener bank | Save |
| All brands table (renderAll, 1058) | Every brand's link: live or off, ideas, tagged ads, submit link | Open / Set up. See P9: not reachable |

### 1e. Public and outside pages

| Page | What | Who |
|---|---|---|
| `locus.go-mobius-digital.com/angles/<slug>` (angles/app.src.js) | The creator hub. CORRECTED: the public tabs are Home, All ideas, Videos that sold (only when the brand has Trybe sellers, from `trybeLeaders`, worker amb.js:384) and Rules (app.src.js:176). "Video ideas", "Example videos" and "Product and rules" are the names of the editor screens in Locus, not the public tabs. No login, no money | Creators |
| `/join/<slug>` on the account-health worker (trybe.js:1177 handleTrybeJoin) | Discord sign in that checks the Trybe roster before letting a creator in | Creators |
| Creator call screen (callscreen.js:1483, opened from Clients > Meetings > Run a call) | What's new, Waiting on a decision (approve videos live), What sold (plays winners), What we want, Questions, One ask | Cole, on the Monday creator calls |
| Monday team call, Trybe block (callscreen.js:1228) | Videos waiting on a decision with Run it / Changes / No, creator videos that sold | Team |
| The `/trybe` chat review (~/.claude/skills/trybe) | One Yes/No page built by Claude: replies to creator DMs, samples, videos to approve, launches, follow ups, VIP moves, creator set moves | Cole. Lives outside Locus, on a claude.ai page |

### 1f. What runs by itself (account-health worker.js:8039-8045, from code)

- Daily Trybe sync per brand (submissions, creators, Meta ads named `trybe=`).
- Slack lines per brand channel when videos sit 3 days, reviews wait 2 days or Discord goes unanswered. On today (from live data: `alerts: true`).
- Discord: Monday "this week's videos" post, Friday winners post, one welcome post at 5pm Central, a question Tue to Thu (per brand switch), daily VIP / warn / remove check (agency switch).
- Creator graduate engine plan every morning for brands on Suggest.
- Jobs for Claude: a scheduled Claude run on Cole's computer does approved jobs in Chrome.

---

## 2. Per view

### Agency view (all brands, team)
- Ads > Trybe shows: This week (default) and Scorecard and queue. From code and live data.
- From live data today (`/api/trybe?act=all`, `/api/trybe/week`, `/api/trybe/scorecard`):
  - 5 brands have a Trybe key: Party Patch, Dartee, Ice & Gold, VetriPaws, Grunk. Lucky is on its own app. Not connected: Bonk, Dental Fresh, SpeedIn, The Golf Sock, Veterinary Formula, Yak.
  - Not launched: Party Patch 25 (22 late, oldest 10 days), Dartee 14 (10 late, oldest 53 days), Ice & Gold 11 (8 late), VetriPaws 2, Grunk 1. Total 53, 40 late.
  - To review: Party Patch 8, Ice & Gold 4, Dartee 2, Lucky 11.
  - Launched, no spend: Party Patch 44, Dartee 11, Grunk 8, Ice & Gold 7.
  - No program is on goal on 7 days. Dartee $113 a sale vs $47 goal, Ice & Gold $173 vs $57, Grunk $87 vs $38, Lucky $186 vs $64. Party Patch spent $16 in 7 days with 357 approved videos.
  - Jobs for Claude: 2 waiting for a yes (move Anthony Kaminski and Patrick Bottinelli to Dartee VIP; Patrick since Nov 21).
- Briefs has no Agency view. Clicking it would switch to the last brand (index.html:5817). The all-brands table in amb.js exists but cannot be reached (P9).
- Creator sets has no Agency view on screen. The route `/api/creator-engine/all` exists and returns 3 brands (Lucky 2 suggestions, Dartee 5, Ice & Gold 0, all three on mode "off"). From live data.

### One brand picked (team)
- 10 sub views (1a) or 5 for Lucky (1c). Opens on Review.
- Wrong view / mixed:
  - "Run the daily check" on the brand's Discord > Members card is an agency-wide switch ("Every brand"), sitting on one brand's page (trybe.js:412). Same for the Discord bot token on a brand's Briefs > Home (amb.js:816) and the Slack lines switch which is only in Agency view. Agency settings are spread over three places.
  - "Who does what", the week routine and the Invite rules only show in Agency view. A person working one brand never sees them.
  - Jobs for Claude only shows in Agency view > This week, under everything else when nothing is waiting. A brand's own waiting jobs (for example Dartee's 2 VIP moves) are not on the brand's page.

### Client login (one brand)
From code (trybe.js:24, 148-200; trybe.js worker:1397-1450; index.html:5391, 5884). UNVERIFIED in a real client session.
- Ads > Trybe shows 3 views: Live, Creators, Briefs. Top tiles: Share of Meta spend, Creator CPA, Live videos. No Update button.
- The server strips Queue, Rules, counts and the portal for a client (worker trybe.js:255) and blocks every write route (403 "That part is the Mobius team's").
- Problems:
  - **Briefs opens the full editor for a client.** `clientTabOk('amb')` is true, amb.js has no client mode, and the server allowlist lets a client write its own brand's link on purpose (brandguard.js CLIENT_RULES 414 to 431: setup, brand, section, order, angle, proof, upload). So a client can turn the link off, change the address, edit ideas, rules and deals, and sees the "Staff only, never on the link" money line (amb.js:1016). CORRECTED: this follows the Oct 10 brand edition rule, so it is a choice, not a hole. The Creator Discord card will fail for a client because no `/api/amb/discord*` route and not `/api/amb/overview` is on the allowlist (403 from the guard). Cole should decide: keep the client as an editor (then remove the staff wording and the broken Discord card) or make it a read-only preview.
  - The tab is named "Trybe" for a client. That is a vendor name. A client thinks of it as "Creators".
  - A client of a brand with no Trybe key still gets the tab and sees "Trybe is not connected yet" (trybe.js:552). Bonk, Yak, SpeedIn and both Synergy brands would see an empty tab.
  - Lucky: `paintLucky` only runs for the team (`!CL()`, trybe.js:170). A Lucky client login would fall to the "not connected" card. Lucky has no client channel today, so low risk.
  - A client sees CPA and ROAS per creator but not what was paid to creators, how many videos came in, or how many were approved. The funnel (in > approved > launched > sold) is on the agency scorecard only.
  - A client cannot approve or comment on creator videos. That may be right (approving pays the creator), but some brands approve their own samples (memory: other brands approve their own), so the client has no place in Locus to do their part.

---

## 3. Problems

### Labels and naming
- **P1. "Review" means three different things.** (a) Trybe > Review = approve creator videos. (b) `review-ui.js` + `review.html` = the client's ad review viewer for Pipeline ads (no creator code in either file, 0 matches for "trybe" or "creator"). (c) `profit/reviews/` = site review documents (Yak site rebuild). Creator videos do not use the shared viewer: no drawing, no threads, no versions, just one note box.
- **P2. One page has four names.** The switch says "Briefs". The page head says "Creator link" (amb.js:363). TAB_TITLE says "Creators" (index.html:5478). The public page calls itself the "creator hub". The code calls it Ambassadors / amb. Inside it, "Home" edits the hub's Home, but the function is paintWeek and the save button says "Save this week".
- **P3. "Trybe" as the tab name.** It is a vendor. Lucky sits under it and is not on Trybe. Cole reads "Creators" as Trybe, so "Creators" is the plain name. Inside the tab there is then a sub view also called "Creators" (the per-creator table), which should become "People" or "By creator".
- **P4. Stale rail and tour text.** The Make rail tooltip still lists "Creators" (index.html:2327) and the tour says "Creators is the public link TRYBE creators film from" under Creative / Make (3862, 4963). The page moved to Ads > Trybe on Nov 5. PAGE_HELP for amb (5081) says "the videos we want, four steps and a checklist", which is the Oct 14 one-board design, not the current hub (Home, All ideas, Videos that sold, Rules).
- **P5. "Queue", "Recuts", "Creator sets", "Rules" do not say what they are.** Plain words: "Not launched yet", "Re-edit winners", "Own ad sets", "Playbook".
- **P6. "Ask for more" vs "Rebook" vs "Follow up".** Three words for chasing a creator. The tile says Ask for more, the default rule text says Rebook, the view says Follow up. And the Creators view's "Ask for more" list is a different list from Follow up > "Sold, then went quiet" (2 sales under account CPA and 14 days, vs any sale and its own day count).
- **P7. Job labels are wrong.** From live data: group chat posts are filed as kind `trybe_chat_send`, so the row reads "Send a Trybe chat message to one creator" under a title "Group post: ...". `trybe_group_post` exists but is not used.

### Structure and length
- **P8. Too many sub views, and two different switches.** The Trybe page draws 10 buttons (trybe.js:24). The shell draws its own switch above Briefs with only 7 (TRYBE_JOBS, index.html:5473): Follow up, Recuts and Creator sets are missing. From Briefs you cannot jump to those three. On Lucky, the Briefs switch shows Queue / Live / Rules, which Lucky does not have.
- **P9. Dead code.** amb.js `renderAll` (the all-brands creator link table, 1058) cannot be reached: `amb` is a brand-only page, so opening it in Agency view switches to a brand. The data is useful (from live data: Bonk and SpeedIn links are live with no submit link; VetriPaws has 31 ideas and 0 tagged ads).
- **P10. Briefs > Home is one very long form.** About 20 fields, then 3 deal blocks of about 14 fields each (over 60 inputs), one Save at the bottom, then the Discord setup card under that. Deals and Discord setup should be their own screens.
- **P11. Agency view > This week is long and mostly static.** The useful part (5 counts) is at the top; the week grid, Invite rules and Who does what are fixed text that never change. Jobs for Claude, the only thing that needs a tap, is appended below all of it when empty and prepended only when something waits.
- **P12. Discord is in two places.** Reading and posting: Trybe > Discord. Building the server and its look: Briefs > Home > Creator Discord card. The empty state even says "Build one in Briefs, Start here, Creator Discord" (trybe.js:451) and "Start here" no longer exists as a screen name (it is "Home").
- **P13. Rules is a text box nobody reads.** The real rules are in Brand settings > Goals and ad rules and in the creator engine. The Rules view also hides the only "Change the key" link, which belongs in settings.
- **P14. Creator sets is a settings form first, results second.** Two raw Meta ids to paste (campaign id, pool ad set id). No picker. The suggestions have no Yes/No; the screen says Cole approves "in the review with Claude". So the page shows work you cannot do there.

### Things that look broken or half-built
- **P15. Queue has no launch.** The biggest number on the page (53 not launched) ends in "go to Trybe, Ads, Build Ads". Locus can already create Meta ads (`/api/launch/create`). CORRECTED: it can also make a partnership ad. `meta_create_ad` takes `sponsor_ig` (the creator's Instagram id) and sets Meta's branded content fields (metawrite.js:493, 593 to 595; launch.js:245, 353). What is missing is the link from a Queue row to that path: the row has no creator Instagram id, no video file handed to Launch, and the ad would need the `trybe=<id>` name so Locus and Trybe count it. Whether Trybe pays the creator's commission on an ad not made by Build Ads is UNVERIFIED (the screen's own hint says to use Build Ads "so the creator gets paid"). Today the only path in Locus is a `trybe_build_ads` Chrome job, and nothing on the Queue screen offers it.
- **P16. "Launched, no spend" has no next step.** Party Patch has 44 and Dartee 11 (from live data). The tile is amber but there is no list of why (ad set off, budget, learning) and no action.
- **P17. Creator engine is "off" everywhere but still has plans.** From live data all three configured brands are mode "off" with fresh plans today (Dartee 5 suggestions). The screen will say "Off" above a list of suggestions. Why (from code, creatorengine.js:375 to 380 and 388): the morning run skips Off brands, but the review read `/api/trybe/creator-moves` and the "Plan now" button both make a plan whatever the mode. So Off only stops the morning run. Off should mean no plan, or the label should say "Plans on demand".
- **P18. Scorecard goals do not match the ad call goals.** From live data the scorecard uses goal cost per sale Grunk $38, Party Patch $30, VetriPaws $20. The Oct 15 goal rule in memory says Grunk $24, Party Patch $21. CORRECTED after verification: this is not a mismatch. The scorecard reads `brands.target_cpa` (worker trybe.js:357), the same brand goal. From live data today Ads > Calls for Grunk also says "cost per sale $41 vs $38 goal", so the goal moved since the Oct 15 note. What is still true: the page does not say where the goal comes from, and Calls judges Grunk on cost per new customer ($43) while the scorecard uses cost per sale ($38).
- **P19. Sent twice.** From live data one follow up went out twice ("connection dropped mid run and the retry sent a second copy"). The Chrome job path has no idempotency check.
- **P20. Dartee's Trybe portal link has no brand id.** From live data `portal` is `https://jointrybe.com/brand` for Dartee (others carry `?b=`). So "Launch in Trybe", "Open Trybe Chat" and "Open Discovery" land on whatever brand Trybe last had open. The Discovery button is hidden for Dartee for the same reason (trybe.js:660).
- **P21. Post as mascot uses a fixed channel list** (announcements, this-week, winners, questions, vip; trybe.js:455) even though each server's real channels are stored. A newer route (`/api/trybe/discord-say`) takes any channel and has no UI.
- **P22. Empty states.** Queue empty: good ("Every approved video has run as an ad"). Live empty: explains the naming rule. Creators empty: one line, no next step. Discord with no server: points at a screen name that no longer exists (P12). Client with no key: fine.
- **P23. The follow up "Have Claude send it" marks the creator Sent at once**, before the job runs (trybe.js:797-799). If the job fails the creator is hidden for 14 days with no message sent.

### Purpose lines
- Trybe has a purpose line (TAB_PURPOSE) and every sub view has a hint. Good.
- Briefs: TAB_PURPOSE exists (index.html:3685) but amb.js draws its own head (`head()`, amb.js:363) and does not call pageHead, so the purpose line is not shown. UNVERIFIED in the browser.
- Lucky view: has a clear line ("Lucky runs its own creator app, not Trybe...").

---

## 4. The creator program end to end, and what is still outside Locus

| Step | In Locus today | Still outside |
|---|---|---|
| **Recruit** (find and invite creators) | Only the written Invite rules and "Open Discovery" links (Agency view) | All of it. Trybe Discovery, by hand or Claude in Chrome. No count of invites sent, accepted or credits left |
| **Applications** (accept creators) | Nothing | Trybe > Creators |
| **Samples** | Follow up > "Sample, no video" list (who owes a video) | Approving samples: Trybe screens (the /trybe skill reads them in Chrome; Trybe API has no sample route). Shipping: the brand / Shopify. No sample cost or stock in Locus |
| **Brief** | Fully in Locus: Briefs editor > the public creator hub. PDF for Trybe | The Trybe campaign page itself (upload the PDF there) |
| **Submissions** | Trybe > Review reads them live | Creators upload in Trybe (or the Lucky app) |
| **Approve** | Fully in Locus: Approve / Changes / Reject, also on the Monday call screen and the creator call screen | Lucky: buttons run inside the Lucky app through Locus. Careful review (frames + transcript) is done by Claude in the /trybe chat, not in Locus |
| **Launch as ads** | Queue shows the backlog and its state in Meta. Creator sets suggests graduate / load / replace | Building the ad: Trybe > Ads > Build Ads (or a Chrome job). Applying creator set moves: Claude via meta_write after Cole's yes in chat. Lucky partnership ads: Ads Manager paste (memory 11-21) |
| **Judge** (scale, cut) | Live and Creators show results; calls are on Ads > Calls | Nothing outside, but two pages to look at |
| **Recut winners** | Fully in Locus: Recuts > Pipeline cards > Slack line to Ravo | Editing in Frame |
| **Follow up** | Lists and drafts in Locus | Sending: Trybe Chat by hand or a Chrome job. Reading replies: Trybe Chat only (the /trybe skill scrapes the inbox in Chrome). No inbox in Locus |
| **Pay / reward** | "Paid by Trybe" on the creator popup (p_trybe_creator.earnings). VIP bar and who passed it. Lucky: payouts owed comes back from the API | Trybe pays. Moving a creator to the VIP pay program: Trybe by Chrome job. Lucky payouts: the Lucky app. No total "what creators cost this month" anywhere |
| **Discord** | Build, look, join link with roster check, members, VIP roles, daily check, Monday / Friday / welcome / question posts, waiting on an answer, post as mascot | Answering a creator: "Answer" opens Discord. Lucky Clubhouse pings by name need the bot API outside Locus (memory 11-21) |
| **Weekly creator call** | Call screen in Locus (Meetings > Run a call) | Recording upload to YouTube and pasting the link into Briefs > Home by hand |
| **Weekly review with Cole** | Data all comes from Locus | The Yes/No page itself is a claude.ai page built by the /trybe skill, not a Locus screen |

### Data Locus has but does not show
- **Lucky app summary** (`/api/lucky/summary`, from live data): payouts owed $76.13, on payout list not sent $45.45, payouts paid 30 days $3,523, creators by level (66 caddie, 23 par, 1 eagle, 4 ace), new joins (3 in 7 days, 44 in 30), link sales, TikTok Shop sales, top creators. The scorecard card for Lucky shows none of it (trybe.js:703 prints only waiting, active creators, Discord).
- **Recut history** (`/api/trybe/recuts`): every recut card made. No screen lists them or shows whether the recut beat the original.
- **Discord gap** (`/api/trybe/discord-gap`): which roster creators have not joined the Discord. No UI.
- **Discord recent messages** (`/api/trybe/discord-recent`): the last messages in every channel. No UI, so reading a server means opening Discord.
- **Creator engine, all brands** (`/api/creator-engine/all`): no Agency view screen.
- **Per creator: `gmv`, `joined_at`, `last_sub_at`** in p_trybe_creator, and `revision` (videos sent back, waiting on the creator) in counts. Not shown. The Creators table only lists creators with a live video, so the full roster (Party Patch has 101 active creators) is nowhere.
- **Per video: `program` (Core or VIP), `angle`, full `transcript`.** Shown in the popup only in part; not filterable. "Which angle do creator winners use" cannot be answered on screen.
- **Approval rate per creator** (used for the VIP bar reason text) is not on the Creators table.
- **Winners style switch** (`/api/trybe/winners-style` v1 / v2) and the manual "post Monday / Friday now" routes (`discord-weekly`, `discord-daily`) have no buttons.
- **Creator link health per brand** (`/api/amb/overview`, from live data): Bonk and SpeedIn links are live with no submit link; VetriPaws 0 tagged ads; Lucky, Yak, Dental Fresh, Veterinary Formula, The Golf Sock have no link.

---

## 5. Recommendations

Size: S = under a day, M = a few days, L = a week or more.

### Rename
1. **Tab "Trybe" > "Creators"** in all three views. Reason: Cole and clients say creators; Lucky is not on Trybe. Keep "Trybe" as the name of the connection only. (S)
2. **Sub view "Creators" > "By creator"**, "Queue" > "To launch", "Recuts" > "Re-edit winners", "Creator sets" > "Own ad sets", "Rules" > fold away (see 9). (S)
3. **"Briefs" page: one name, "Creator brief"**, used in the switch, the page head and TAB_TITLE. Inside it "Home" stays (it matches the hub). (S)
4. **One word for chasing a creator: "Follow up".** Drop "Rebook" and make "Ask for more" a filter of Follow up. (S)

### Regroup (the main fix for "too many buttons")
5. **Four groups instead of ten buttons**, each a job a person does:
   - **Today** (default): what needs a tap for this brand. To review (n), To launch (n), To answer in Discord (n), Follow ups due (n), Jobs waiting for a yes (n), creator set suggestions (n). Each row opens its list.
   - **Videos**: To review, To launch, Live, Re-edit winners (one list with a state filter).
   - **People**: By creator (full roster, not only live), Follow up, Own ad sets, VIP.
   - **Community**: Discord (read, post, members), Creator brief.
   - Settings (gear): Trybe key, playbook text, Discord setup and look, creator set limits.
   Reason: matches Review > Launch > Judge > Chase, and puts counts first. (M)
6. **One switch, drawn once.** Delete TRYBE_JOBS in index.html and let the page draw the same switch above Briefs, so Follow up / Recuts / Creator sets are never missing and Lucky gets its own list. (S)
7. **Agency view = the scorecard first, the routine second.** Lead with the funnel per brand (in > approved > launched > sold, late count in red) and Jobs for Claude. Move the week grid, Invite rules and Who does what into a "How we run creators" help drawer. (S)
8. **Agency settings in one place.** Slack lines switch, Discord bot token, Discord sign-in secret, the daily check switch: all to Agency settings > Integrations > Creators. Leave per-brand ones on the brand. (S)
9. **Remove the Rules text view.** Put the 7 lines in the help drawer; move "Change the key" to settings. (S)

### Fix
10. **Client login: decide what the Creator brief is for a client.** Today the server lets a client edit it on purpose (brand edition rule). Either keep that and clean the screen (no "Staff only" lines, no Discord setup card that 403s), or make it a read-only preview and take the `amb` writes off CLIENT_RULES in both brandguard copies. Reason: a client can switch the link off or rewrite the brief today, and nothing on screen says that is intended. Check in a real client login first. (S)
11. **Hide the Creators tab for a client whose brand has no creator program** (no Trybe key, not Lucky). (S)
12. **Portal link for Dartee**: store the Trybe brand id on connect so every "open in Trybe" link lands on the right brand. (S)
13. **Follow up "Have Claude send it": mark Sent when the job is done, not when queued**, and add a guard so a retry cannot send twice. (S)
14. **Creator engine: "Off" should not show a plan**, or rename the two modes "Plan when I ask" / "Plan every morning". Replace the two raw id boxes with a campaign and ad set picker (meta_live already lists them). (S to M)
15. **Scorecard: say where the goal comes from** ("goal from Brand settings") and say which measure it is (cost per sale, while Calls may judge the brand on cost per new customer). The $38 vs $24 gap was an old note, not a bug. (S)
16. **Post as mascot: use the server's real channel list** (the `discord-say` route already does). (S)
17. **Stale text**: Make rail tooltip, the two tour steps, PAGE_HELP for amb, "Start here" in the Discord empty state, job kind for group posts. (S)

### Build new
18. **Launch from the Queue.** A "Launch" button per video (and "Launch all N") that queues the Build Ads job and shows its state on the row, so the 53 never-launched videos have a button where the number is. Longer term ask Trybe for a Build Ads API. (M)
19. **"Launched, no spend" list with a reason and a fix**: ad set off, paused by hand, in learning with no budget, rejected. One tap to open the ad set or move the ad into the creator campaign. Party Patch alone has 44. (M)
20. **Yes / No inside Locus for creator set moves and VIP moves.** The same rows the /trybe chat page shows, on the brand's Today screen, applied through meta_write with the Change Log. Keeps "Locus suggests, Cole approves" but drops the chat step. (M)
21. **Creator inbox.** Unanswered Trybe DMs and Discord questions in one list per brand with a drafted reply and Send. Today Discord answers open Discord and Trybe DMs are only seen when Claude scrapes the chat. Needs the Chrome job for Trybe until there is an API. (L)
22. **Samples and applications screen.** Pending sample requests and creator applications with Approve / No (Grunk: 1 polo + 1 hat rule built in), sample cost per brand, and "sample sent, video owed by <date>". Same Chrome job limit. (L)
23. **Recruiting numbers.** Invites sent, accepted, first video within 14 days, per week per brand, against the Invite rules ("keep the ones who deliver"). Today there is no way to see if recruiting works. (M)
24. **Creator cost and pay.** One line per brand per month: paid by Trybe (or Lucky payouts), samples, ad spend on creator ads, sales, so the program has a real return. Add Lucky's payouts owed to its scorecard card. (M)
25. **Client "Creators" page.** Plain funnel for the month (videos in, approved, live, sold), top 5 videos that sold with play buttons, top creators, what we asked creators to film this week (read-only brief), and what we need from the client (samples to ship, product questions from creators). Reason: this is the WelLTV-style "here is what your program did" view; today a client gets two tables. (M)
26. **Recut results.** List past recuts with original vs recut cost per sale. The data route exists. (S)
27. **Reuse the ad review viewer for creator videos** (notes pinned to a time in the video, versions when a creator re-uploads). Reason: one "Review" in Locus instead of three. (L, only if the note box is not enough)
28. **Roster view in By creator**: everyone in the program, not only those with a live video, with joined date, videos sent, approval rate, in Discord or not (the discord-gap route), last message. (M)
29. **Agency "Creator briefs" health row** on the scorecard: link live or off, submit link missing (Bonk, SpeedIn today), ideas with no example video. Reuses `/api/amb/overview` and lets the dead `renderAll` go. (S)

### Remove
30. `amb.js renderAll` once 29 exists. (S)
31. The second copy of the Discord invite field on Briefs > Home (the build already puts the invite on the hub). UNVERIFIED that both are in use; check before removing. (S)

---

## Verification

Second pass by a skeptic agent, 2026-11-23. Read-only. "Code" = I found it in the repo. "Live" = I pulled it from the Locus API today as Cole. Wrong statements above were fixed in place and marked CORRECTED.

### Short version claims
| Claim | Verdict | Evidence |
|---|---|---|
| 53 approved videos have no ad, 40 late | CONFIRMED (live) | `/api/trybe/week`: launch 25+14+11+2+1 = 53, stale 22+10+8 = 40 |
| 14 to review on Trybe brands, 11 on Lucky | CONFIRMED (live) | review 8+2+4 = 14, Lucky 11 |
| 2 VIP moves wait, one since Nov 21 | CONFIRMED (live) | `/api/trybe/jobs`: Anthony Kaminski (Nov 23), Patrick Bottinelli (Nov 21), both Dartee, status waiting |
| Party Patch 44 launched no spend, oldest Dartee 53 days | UNVERIFIED | not re-pulled (`/api/trybe?act=all` not re-run) |
| "24 screens behind one word" | UNVERIFIED | a count by the first agent; the parts are confirmed (10 + 2 + 5 views, 6 editor screens) |
| Client can open the creator link editor = a leak | WRONG as framed | It is allowed on purpose: brandguard.js CLIENT_RULES 414 to 431 list every amb write for a client. Fixed in place |

### Inventory
| Claim | Verdict | Evidence |
|---|---|---|
| 10 sub views for the team, 3 for a client | CONFIRMED (code) | trybe.js:24 |
| Client sees 3 of 6 top tiles | CONFIRMED (code) | trybe.js:193 to 198 |
| Lucky has its own 5 views, team only | CONFIRMED (code) | trybe.js:254, 170 |
| Agency view = This week + Scorecard and queue | CONFIRMED (code) | trybe.js:560 |
| Creator sets has no Yes/No, only Save, Plan now, Copy | CONFIRMED (code) | trybe.js:281 to 304 |
| Public hub tabs "Home, Video ideas, Example videos, Product and rules" | WRONG | Public tabs are Home, All ideas, Videos that sold, Rules (angles/app.src.js:176). Fixed in place |
| Daily jobs at worker.js 8039 to 8045 | CONFIRMED (code) | trybeTick, creatorEngineTick, discordWelcomeTick at 8037 to 8045 |
| Slack lines are on | UNVERIFIED | not re-pulled; the first agent read `alerts: true` |

### Views
| Claim | Verdict | Evidence |
|---|---|---|
| Briefs has no Agency view; opening it switches to a brand | CONFIRMED (code) | `amb` is not in VIEW_BOTH (index.html:5413), so show() calls setViewAct(lastClient()) (5817) |
| `/api/creator-engine/all` exists, 3 brands, all "off", fresh plans | CONFIRMED (live + code) | Lucky 2 suggestions, Dartee 5, Ice & Gold 0, all mode off, plans dated Nov 23 |
| "Run the daily check" is every brand, on one brand's card | CONFIRMED (code) | trybe.js:403; the route writes one global setting (worker trybe.js:1557) |
| Jobs for Claude only in Agency view | CONFIRMED (code) | jobsCard is only called from weekView (trybe.js:673) |
| Server blocks every write route for a client | CONFIRMED (code) | worker trybe.js:1448; only GET /api/trybe and /api/trybe/video are on CLIENT_RULES (268, 269) |
| Client with no Trybe key sees "not connected" card | CONFIRMED (code) | trybe.js:171, 552 |
| A Lucky client login falls to "not connected" | CONFIRMED (code) | trybe.js:170 (`!CL()`), and `/api/lucky/*` is not on CLIENT_RULES |
| Creator engine closed to clients | CONFIRMED (code) | creatorengine.js:355 |

### Problems
| # | Verdict | Evidence |
|---|---|---|
| P1 Review means three things; review-ui has no creator code | CONFIRMED (code) | 0 matches for trybe or creator in review-ui.js and review.html; profit/reviews holds only `yak` |
| P2 One page, four names | CONFIRMED (code) | amb.js:363 "Creator link"; TAB_TITLE amb "Creators" (5478); switch "Briefs" (5473); "Save this week" (amb.js:780) |
| P4 Stale rail and tour text | CONFIRMED (code) | index.html:2327, 3862, 4963, 5081. Date of the old design fixed in place |
| P7 Group posts filed as trybe_chat_send | CONFIRMED (live) | three "Group post" jobs on Nov 23 carry kind trybe_chat_send |
| P8 Shell switch has 7, page has 10 | CONFIRMED (code) | TRYBE_JOBS (5473) lacks Follow up, Recuts, Creator sets |
| P9 renderAll cannot be reached | CONFIRMED (code) | amb.js:353 only runs when act is "all"; show() never leaves it at "all" for this page |
| P12 "Start here" no longer exists | CONFIRMED (code) | trybe.js:451, and also in the week routine text at 600 and 612 (the report missed those two) |
| P13 Change the key hides in Rules | CONFIRMED (code) | trybe.js:549 |
| P14 Two raw Meta ids to paste | CONFIRMED (code) | trybe.js:285, 286 |
| P15 Queue has no launch | CONFIRMED (code) | trybe.js:494 to 509 |
| P15 "Locus cannot make partnership ads" | WRONG | metawrite.js:493, 593 supports `sponsor_ig` partnership ads. Fixed in place |
| P16 Launched no spend has no next step | CONFIRMED (code) | only a tile and a filter |
| P17 Engine "off" with plans | CONFIRMED (live + code) | cause added in place |
| P18 Scorecard goal mismatch | WRONG | Same brand goal (`brands.target_cpa`); live Calls also shows Grunk $38. Fixed in place |
| P19 Sent twice | CONFIRMED (live) | job 082495684254 (Zack Phillips, Nov 13) |
| P20 Dartee portal has no brand id | CONFIRMED (live) | `/api/trybe/week`: Dartee portal is `https://jointrybe.com/brand` |
| P21 Fixed channel list; discord-say has no UI | CONFIRMED (code) | trybe.js:455; worker trybe.js:1545; no caller in profit/ |
| P23 Follow up marked Sent before the job runs | CONFIRMED (code) | trybe.js:800 to 803 |
| Briefs purpose line not shown | CONFIRMED (code) | amb.js:363 draws crumb + title only. Not checked in a browser |
| P3, P5, P6, P10, P11, P22 | CONFIRMED as descriptions (code) | these are naming and layout opinions; the facts under them match trybe.js and amb.js |

### "Data Locus has but does not show"
| Claim | Verdict | Evidence |
|---|---|---|
| `/api/trybe/recuts`, `discord-gap`, `discord-recent`, `winners-style`, `discord-weekly`, `discord-daily` have no UI | CONFIRMED (code) | none of these paths appear in profit/*.js |
| `/api/creator-engine/all` has no screen | CONFIRMED (code) | no caller in profit/ |
| `/api/lucky/summary` numbers not on the Lucky card | CONFIRMED (code) for the card (trybe.js:700 to 712 prints none of it). The dollar figures were not re-pulled: UNVERIFIED |
| `/api/amb/overview` health facts (Bonk, SpeedIn, VetriPaws) | UNVERIFIED | not re-pulled |
| Creators table lists only creators with a live video | CONFIRMED (code) | trybe.js:531 |

### Not rechecked
Line numbers inside callscreen.js, the Lucky app payload shapes, and anything that needs a browser or a real client login. Treat those as UNVERIFIED.

---

## Missed

Things in this area the first report did not list. All from code unless marked live.

1. **Anyone on the team can say Yes to a Job for Claude, for any brand.** `/api/trybe/jobs`, `/jobs/decide` and `/jobs/done` run before the brand check (worker trybe.js:1456 comes before the `allowed(act)` line at 1470). A teammate limited to one brand can read every brand's jobs (creator names and message text), add an already approved job for another brand, and approve a VIP pay move. The card says "Needs your yes" as if only Cole can. Fix: owner only for decide, brand check on list and add. (S)
2. **A waiting job disappears after 14 days.** `listJobs` only reads the last 14 days (worker trybe.js:1368 to 1371). A VIP move nobody answered drops off the card without being declined. Patrick's move (Nov 21) will vanish on Dec 5. (S)
3. **The creator backlog also shows on Ads > Calls.** The Buyer list has a `creator` kind: one line per brand for approved videos that sat 3 days (buyerlist.js:61, 602). So the same number lives on Trybe > Queue, the Agency scorecard, the Slack line and Calls. The report reads as if Queue is the only place.
4. **Launch already knows creator ads.** launch.js has a creator path (274 to 284, 353): its own ad set pick for creator or partnership campaigns, plain copy, and `sponsor_ig`. A "Launch" button on a Queue row could reuse it. This changes recommendation 18 from "Chrome job only" to "try the Launch path first, Chrome job as the fallback".
5. **Nine Discord routes have no screen.** profit worker discord.js has `create`, `delete` (a mascot post), `edit`, `messages`, `owner`, `quiet`, `revoke-invites`, `tidy` and `vip` (give or take the VIP role by hand). amb.js and trybe.js only call `discord`, `token`, `server`, `build`, `look`, `recap`, `post`. So a wrong mascot post cannot be deleted or edited from Locus, and a VIP role cannot be set by hand.
6. **Post as mascot cannot ping or pin from the screen.** The route takes `ping` (@everyone in announcements and this-week) and `pin` (discord.js:23, 333). The box in Trybe > Discord sends neither (trybe.js:472). Cole's Nov 16 rule was that the call post must notify people.
7. **The public hub has a "Videos that sold" tab** fed by Trybe data (`trybeLeaders`, worker amb.js:384; app.src.js:176). The editor has no screen that shows or controls it. Worth checking against the "no sales counts to creators" rule. UNVERIFIED what it prints.
8. **The creator link reads Trybe tables.** profit worker amb.js reads `p_trybe_sub` and `p_trybe_ad` (the board fills from Trybe videos). So Briefs and Trybe are one data set already, which supports merging them into one tab.
9. **Review does not show the program or let you filter.** The review route returns `program` (Core or VIP) per video (worker trybe.js:1485) and the screen drops it (trybe.js:213). There is also no bulk approve and no "watched" mark. Party Patch has 8 waiting.
10. **Trybe is in the Strategist's knowledge.** `docs/strategist-brain/knowledge/creator-graduate.md` holds the creator set rules, and tests exist (`test-trybe.mjs`, `test-creatorengine.mjs`). The Rules text box (P13) is a third copy of rules, after Brand settings and this file.
11. **The /trybe review has its own page kit.** `.claude/skills/trybe` and `.claude/skills/_review-page` (shared with /whatnot) build the Yes/No page outside Locus. If recommendation 20 is built, that page kit is the thing being replaced.
12. **The week routine text is hard coded with names and times** (trybe.js:587 to 625: "Cole for now", "Ahsan, Noma", call times 4:30 to 7:00, brand order). A team change or a new brand needs a code change. It also still says "Briefs, Start here" twice.
13. **Lucky announcements are fixed to two Discord channels** (announcements, wins; trybe.js:349) and cannot tag a creator. Memory says tagging Aces needs the bot API outside Locus.
14. **Client login, more detail.** The shell hides Review, Queue, Discord and Rules for a client (index.html:5884), and the page hides Follow up, Recuts and Creator sets. So a client sees Live, Creators, Briefs. The creator popup hides "Not run yet" and "Message them in Trybe" but still shows "Paid by Trybe" (trybe.js:840). Decide if a client should see creator pay.
15. **Live side note (not this area).** `/api/buyer-list` for Grunk returns a note "D1_ERROR: variable number must be between ?1 and ?100". Something in Calls passes more than 100 ids to one query. Pass this to the Ads audit.
16. **Tables.** `p_dc_member` and `p_dc_join` (Discord members and join tokens) and `p_claude_job` back the Members card and Jobs. `p_trybe_creator` is read in only 5 places; its `gmv`, `joined_at`, `last_sub_at` are never shown (agrees with the report).
