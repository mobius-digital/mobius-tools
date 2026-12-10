# Round 2: unused abilities, part 3 (the work tools)

Date: 2026-11-23. Read-only research. Nothing was edited, sent or changed in any tool.

Covers: Google Ads, Merchant Center, TikTok, Slack, Fireflies, Asana, Frame.io, Discord, Google Drive, Calendar, Gmail and Meet, Attentive, Amazon, Higgsfield, the Claude API. Then the tools Locus could replace.

How to read this:
- `ah/` = `account-health/worker/src/`, `pw/` = `profit/worker/src/`. "Code" means I read it in this worktree today.
- "Docs" means I opened the vendor's public page today. The link is on the line.
- GUESS = my judgement, not checked. NOT CONFIRMED = I looked and could not confirm it today.
- Sizes: S = under a day, M = a few days, L = a week or more. All sizes are guesses.
- This adds to `integrations.md`, `ads-platforms.md`, `clients-meetings.md`, `make.md` and gameplan sections 7 and 8. Where an idea is already in the gameplan I give its id (M6, A22 and so on) and only add what is new.

## The short version

1. The biggest free win is **Fireflies**. Locus pulls only the raw sentences and pays Claude to re-read every call (`ah/meetings.js:99`, `:181`). Fireflies already returns talk time per speaker, sentiment, topics, chapters, the audio and video links, and who joined and left, at no extra cost. None is pulled.
2. The second is **Google Ads depth for Performance Max and Shopping**. Locus reads campaigns, ads, asset group names and search terms. It does not read which pictures and headlines work, which products spend, where the ads ran, lost impression share, or Google's own recommendations. All are one query each on the access we already hold.
3. **Frame.io can push to Locus**. Frame has webhooks for comments, new versions and "share viewed". Locus polls hourly and reads no comments. One webhook removes the hourly pull, its wrong-file bug, and tells us when a client opened a review link.
4. **The Claude API bill can drop with no quality change**. 10 call sites still name Haiku 4.5, which costs 10 times Haiku 5.5. No job uses the Batch API (half price) though several run overnight. Only 7 of 21 files that call Claude use prompt caching.
5. **Slack**: Lists, user groups, bookmarks and channel canvases are unused. A pinned canvas per client channel ("what we are doing this week, what we need from you") is the cheapest client-facing thing Locus could ship.
6. **Fireflies webhook risk**: Fireflies says its old webhook is deprecated. Locus's handler was written for the old shape. It looks like the new shape still gets through, but nobody has checked which one is set up. If it stops, the hourly poll is the only thing left.
7. **Not worth building**: Attentive reporting (their API has none), Slack huddle notes (no API), Asana portfolios and workload (we are leaving Asana), TikTok Shop (no brand sells there that I can see).
8. **Tools Locus could replace outright**: Calendly (S to M), Frame review (already planned), Asana (already planned), any e-sign or form tool (already replaced, check nobody still pays). Fireflies should stay.

---

## 1. Google Ads

### What Locus uses today (code)
- Read queries on eight resources only: `campaign`, `customer`, `customer_client`, `ad_group_ad`, `asset_group`, `search_term_view`, `campaign_search_term_insight`, `change_event` (`ah/google.js:223`, `:224`, `:251`, `:283`, `:284`, `:301`, `:443`, `:371`). Plus `ad_group` and `ad_group_criterion` for the keyword writes (`ah/googlewrite.js:50`, `:58`).
- Search terms: top 50 by spend (`ah/google.js:301`). Performance Max search categories for the top 4 campaigns, leak finder only (`ah/google.js:441` to `:443`).
- Asset groups: name, status, strength, final URLs, totals (`ah/google.js:284`). Not the assets inside them.
- Writes: status, budget, target ROAS or CPA, rename, keywords, keyword bid, negatives, RSA text (`integrations.md` item 3f).
- Already in the gameplan: A22 (block button on each search term row), A35 (ad groups and keywords). `ads-platforms.md:215` to `:221` lists Shopping products, Merchant Center, impression share, conversion actions, geo and device, quality score and recommendations as "not read". This section says what each would give and where it goes.

### What the API gives that Locus does not use

| # | What | Which Locus page | Value | Size |
|---|---|---|---|---|
| G1 | **Asset report for Performance Max**: each picture, video, headline and description in an asset group with its own numbers and status (`asset_group_asset`). Docs: https://developers.google.com/google-ads/api/docs/performance-max/reporting | Ads > Google > Ads, inside the asset group row | High. Today the row says "strength: good" and nothing else. This answers "which of our pictures is Google actually using". Feeds creative briefs. | M |
| G2 | **Top combinations** (`asset_group_top_combination_view`): the headline plus picture pairs Google shows most. Same doc. | Same place, a "Shown most" strip | Medium. Good for the client: "this is the ad people see". | S after G1 |
| G3 | **Products that spend** (`shopping_performance_view`, `shopping_product`, `asset_group_product_group_view`). Same doc. | Ads > Google, a new Products tab. Also Products group. | High for Dartee, Lucky, Bonk, Grunk (all have Google direct, `integrations.md` 1c). Shows the product eating the budget with no sales. | M |
| G4 | **Where Performance Max ran** (`performance_max_placement_view`) and split by channel. Same doc. | Ads > Google > Campaigns, row detail | Medium. Answers "is this all YouTube and Display junk". | S |
| G5 | **Full Performance Max search terms** (`campaign_search_term_view`). The doc lists this resource; Locus uses the older category insight. NOT CONFIRMED that every account returns rows. | Ads > Google > Search terms | Medium. Would let the block button (A22) work on Performance Max terms too. | S |
| G6 | **Lost impression share** (budget vs rank) on Search and Shopping campaigns. These are plain metric fields on `campaign` (from my knowledge of the API; `ads-platforms.md:217` says "one field away"). | Ads > Google > Campaigns, one column: "Missed because of budget: 34%" | High. It is the one number that says raise the budget or fix the ads. | S |
| G7 | **Google's recommendations and optimization score**: read with a query, apply or dismiss by API, up to 100 at once. Docs: https://developers.google.com/google-ads/api/docs/recommendations | Suggested changes (the page the gameplan already plans), as one more source next to Locus's own calls | Medium. Many are "spend more". Show them, never auto-apply. Dismissing the junk ones in bulk is the real win. | M |
| G8 | **Conversion actions**: what each account counts as a conversion and which are "primary". From my knowledge of the API (`conversion_action` resource); not opened today. | Brand settings > Integrations, Google card: "Counts: Purchase (primary), Add to cart (primary, wrong)" | High as a one-off check. Google's count ran 40% under Triple Whale (memory note, tw-attribution). A wrong primary action breaks bidding. | S |
| G9 | Geo, device, hour and audience splits. | Not doing. The gameplan parked breakdowns (A24). | Low | - |

### Merchant Center (not connected at all)
- Code: no call. `integrations.md` line 284. The service account does not hold the scope (`ads-platforms.md:216`).
- Docs: the Merchant API gives account-level issues (`accounts.issues.list`), per-product status with item-level issues, and counts by country (`aggregateProductStatuses`). https://developers.google.com/merchant/api/guides/accounts/aggregate-product-statuses
- Docs: a Reports sub-API covers product performance, pricing, market data and competitors, one view per request, standalone and sub-accounts only. https://developers.google.com/merchant/api/guides/reports/overview
- What to build: a "Shopping feed" card on Ads > Google: products approved, limited, disapproved, the top 5 reasons, and a leak in the leak finder when a best seller is disapproved. Value: high for the four brands on Google Shopping. Size: M. Needs each client to add the Mobius Google account as a user in their Merchant Center, so it belongs on the connect link too.
- The gameplan ranks this "later, only if asked" (7.2 row 5). I would move it up one step: it is the only Google item where a client loses sales silently and nobody at Mobius would see it.

---

## 2. TikTok

### What Locus uses today (code and live)
- Ads: code only. One report at campaign level (`ah/tiktok.js:70`, `:71`), advertiser info (`:45`), status and budget writes (`ah/tiktokwrite.js:21` to `:23`, `:96`, `:97`). Live: `app: false, connected: false` (`integrations.md` verification). Nothing has ever run.
- Posting: Content Posting API keys set, Lucky in draft mode (`ah/socialpost.js:50`).
- Not in code at all: ad level and creative level, video watch numbers, Spark Ads, audiences, pixel, Shop (`ads-platforms.md:227`).

### What is there to use

| # | What | Which Locus page | Value | Size |
|---|---|---|---|---|
| T1 | **Finish the developer app.** Everything below waits on it. Memory says submitted 10-08; live says no app id. | Agency settings > Integrations | Blocker | S (Cole's time) |
| T2 | **Ad level report with video numbers** (2 second views, 6 second views, watch time, per ad). Same report endpoint Locus already calls, at ad level. From my knowledge of the API; the docs portal did not load for me today. | Ads > TikTok, the same ad wall as Meta | High once T1 is done. Without it TikTok is a totals page. | M |
| T3 | **Spark Ads through the API**: turn a creator's post code into an ad. TikTok's help pages confirm the code flow (creator makes a code in the app, advertiser adds it, up to 20 at once): https://ads.tiktok.com/help/article/spark-ads-creation-guide?lang=en . The API endpoint names are NOT CONFIRMED today (from memory they are under `tt_video`). | Ads > Trybe (creator board): a "Paste the TikTok code" box per approved video, then Launch | High for the creator program. Trybe videos are the obvious Spark content, and Meta partnership ads already need a paste by hand. One box for both. | M to L |
| T4 | **Spark Ads Recommendation API**: TikTok suggests which organic posts to boost. Listed as part of the "Organic API": https://ads.tiktok.com/help/article/marketing-api?lang=en | Ads > TikTok, a "Worth boosting" strip | Low to medium. GUESS: only useful once a brand posts often. | M |
| T5 | **TikTok Shop** (orders, affiliate creators, sample requests) and **GMV Max**. TikTok has affiliate APIs (https://developers.tiktok.com/blog/2024-tiktok-shop-affiliate-apis-launch-developer-opportunity). I could not open the Shop Partner docs today. | None yet | Low today. GUESS: no current brand sells on TikTok Shop (Lucky's social shops note is in memory, not checked). Do not build until a brand is live there. | L |

Plain statement: TikTok is the one place where Locus has code and no access. Do T1, then T2. Leave the rest.

---

## 3. Slack

### What Locus uses today (code)
- Posting, updating, scheduling, channel create and invite, search, files, reactions, pins, modals (`integrations.md` item 8).
- Events listened to: `message` (the index), `member_joined_channel`, `reaction_added`, `app_mention` (`ah/worker.js:7616`, `:7618`, `:7625`, `:7642`).
- Canvases: one use. Ask Locus can make a stand-alone canvas (`ah/stratdata.js:123`, `:128`).
- Scheduled messages: Ask Locus only (`ah/slackwrite.js:193`).
- Not used: reminders, user groups, bookmarks, Lists, channel canvases, workflow triggers, the assistant side panel, calls. (Grep of both workers found none.)

### What Slack gives that Locus does not use

Method list from Slack's own reference today: https://docs.slack.dev/reference/methods

| # | What | Which Locus page | Value | Size |
|---|---|---|---|---|
| S1 | **A channel canvas per client channel** (`conversations.canvases.create`, then `canvases.edit` to keep it fresh). One pinned doc at the top of the channel: this week's plan, what changed in the ads, what we need from you, next meeting, links to their Locus pages. | Written by Locus from Updates, Requests and Meetings. No new Locus page. | High. Clients live in Slack and most do not open Locus (gameplan 8.2). This puts the Locus answer where they already are and adds zero new posts (fits the Slack noise rule, PR #292). | M |
| S2 | **Bookmarks** (`bookmarks.add`): the link bar at the top of a channel. Add "Your ads", "Updates", "This week's report", "Review link" to every client channel at New client setup. | Agency settings > Clients > New client (one more step) | Medium. Stops "where is the link" questions. | S |
| S3 | **User groups** (`usergroups.create`, `usergroups.users.update`): `@dartee-team`. Locus knows who works on each brand. | Mobius > Team > Access | Low to medium. Lets a client tag the right people with one word. Also fixes "tag first, say who" by giving Locus one handle per brand. | S |
| S4 | **Slack Lists** (`slackLists.items.create`, `.update`, `.list`): a real task list inside Slack. | Mirror of Requests > "We need from you" for one client channel | Medium, as a test. A client can tick "sent the photos" in Slack and Locus reads it back. GUESS: Lists need a paid Slack plan; not checked. | M |
| S5 | **Reminders** (`reminders.add`). | Not needed. | Low. The gameplan already rides reminders on the 5am DM (M9, rule 44). Slack reminders would be one more ping. Also they need a user token for most uses (from memory, NOT CONFIRMED). Skip. | - |
| S6 | **Workflow triggers**: a Slack form anyone can start ("New request", "New idea") that posts to a Locus webhook. | Requests, Ideas | Low. Locus already has modals (`views.open`). Skip unless a client asks. | - |
| S7 | **Assistant side panel** (`assistant.threads.*`): Ask Locus as Slack's built-in AI app panel with suggested prompts per channel. | Ask Locus | Medium. Nicer than @mentions, and prompts can be per brand ("What changed in Dartee's ads this week?"). | M |
| S8 | **Huddle notes**. There is no Slack API for huddle recordings or transcripts; the notes live in a canvas (third-party source, Recall.ai, who sell a workaround: https://www.recall.ai/blog/get-recordings-and-transcripts-from-slack-huddles-api). Slack's own `files.info` page does not mention huddles. | None | Not possible in a clean way. If the team huddles a lot, the only route is reading the notes canvas by id (`canvases.sections.lookup`), which is brittle. Skip. | - |
| S9 | **Scheduled messages as a normal send option** (`chat.scheduleMessage`, already wired for Ask Locus). | Every "Post to client" button gets "Send at 9am their time" | Medium. Cole writes at night; clients should get it in the morning. | S |

Best one: S1. It is the WelLTV idea ("the client always knows where things stand") delivered in the tool the client already opens.

---

## 4. Fireflies

### What Locus uses today (code)
- Two queries. List: id, title, date, duration, organizer (`ah/meetings.js:98`). One call: the same plus participants, attendee names and emails, and every sentence with speaker and start time (`ah/meetings.js:99`).
- Claude Sonnet then reads the whole transcript to make the summary, decisions, tasks and asks (`ah/meetings.js:49`, `:181`). 5 to 17 cents a call (`clients-meetings.md:47`).
- In: a webhook plus an hourly poll (`ah/meetings.js:290` to `:300`, `:256`).
- Already in the gameplan: auto file with undo, decisions log, store the transcript, deep links to the moment (M1, M4, M5, M8; `clients-meetings.md` A2, A9, A10, B).

### What Fireflies gives that Locus does not ask for

Field list from Fireflies' docs today: https://docs.fireflies.ai/graphql-api/query/transcript . Full index: https://docs.fireflies.ai/llms.txt

| # | What | Which Locus page | Value | Size |
|---|---|---|---|---|
| F1 | **Talk time per speaker** (`analytics.speakers`: minutes, share of the call, words per minute, longest monologue, questions asked). | Meetings > Past, on the meeting row. Agency view: one line per client per month. | High for an agency owner. "Cole talked 78% of the Dartee call" and "the client asked 14 questions" are coaching numbers nobody has today. A client who stops talking is a churn sign. | S (add fields to one query) |
| F2 | **Sentiment** (`analytics.sentiments`: positive, neutral, negative share; also per sentence in `ai_filters.sentiment`). | All clients list: a small trend per client across calls | Medium. Treat as a hint, not a score. Useful only as a trend ("three calls in a row more negative"). GUESS on how reliable it is. | S |
| F3 | **Fireflies' own summary** (`summary.overview`, `short_summary`, `action_items`, `topics_discussed`, `transcript_chapters`, `keywords`, `meeting_type`). | Meetings row: use `short_summary` as the instant recap the minute the call ends, before Claude runs. Use `action_items` as a cross-check: an item Fireflies found and Claude did not is shown as "Maybe". | Medium. Does not replace Locus's read (ours knows brands, owners, Asana). It gives a free second opinion and a recap with zero wait. | S |
| F4 | **Chapters with times** (`summary.transcript_chapters`) and **audio and video links** (`audio_url`, `video_url`, `transcript_url`). | Meetings > Past: a chapter list where each line jumps to that moment. Decisions log links. | Medium. Makes "store the moment" (gameplan A10) nearly free. NOT CONFIRMED whether the media links expire. | S |
| F5 | **Who joined and when** (`meeting_attendance`: join and leave time). | Meetings row: "Fela joined 12 minutes late, left at 31". Client health. | Low to medium. | S |
| F6 | **Soundbites** (`createBite`, `bites`): cut a clip from start time to end time. | Decisions log: "Play the 20 seconds where they agreed to the budget". Also client testimonials said on a call, for the brand file. | Medium. GUESS: most useful when a client later says "we never agreed to that". | M |
| F7 | **AskFred** (create and continue a thread about one meeting or across meetings). Docs index above. | Ask Locus tool: "what did we promise Dartee in October" | Low. Locus should store the transcript and let its own Strategist search it (gameplan A9). AskFred would be a second brain with different answers. Skip. | - |
| F8 | **Upload audio** (`uploadAudio`): send any recording to Fireflies for a transcript. | Meetings > "Add a recording": Discord creator calls, a phone call, a Loom. | Medium. Creator calls run on Discord and never reach Locus (`clients-meetings.md:203`). This is the cheap door. | S to M |
| F9 | **Add the bot to a live meeting** (`addToLiveMeeting`) and **active meetings** query. | Meetings > Today: "Fireflies is not in this call. Send it." | Medium. Fixes the silent failure where a call is simply not recorded (the Yak Teams link pasted in Slack, `clients-meetings.md:195`). | S |
| F10 | **Webhooks V2**: three events (`meeting.transcribed`, `meeting.summarized`, `meeting.bot_joined`), retries, resend when notes change. V1 is deprecated and read-only. Docs: https://docs.fireflies.ai/graphql-api/webhooks-v2.md | No page. Back end. | Risk fix. Locus's handler reads `meetingId` or `meeting_id` and `eventType` or `event_type` (`ah/meetings.js:297`, `:298`). V2 sends `event`, so the type check is skipped and every V2 event, including `meeting.summarized` and `meeting.bot_joined`, would start a read (`:300`). NOT CONFIRMED which version is set in Fireflies, or whether a second read is de-duplicated. Check the setting, then handle `event` by name. `bot_joined` is also the free signal for "the meeting has started". | S |
| F11 | **Channels** (Fireflies folders) and `updateMeetingChannel`, `updateMeetingTitle`, `updateMeetingPrivacy`, `shareMeeting`. | After Locus picks the brand, file the call into that brand's Fireflies channel and share it with the client contact if Cole ticks a box. | Low to medium. Keeps Fireflies tidy for free. Sharing a recording with a client is a "draft first" action. | S |
| F12 | **Realtime API** (live transcript events). Listed in the docs index. | Meeting screen: live notes while the call runs | Low now. The meeting screens are barely finished (`clients-meetings.md`). Later. | L |

Do first: F10 (risk), then F1 + F3 + F4 + F5 as one change to one query.

---

## 5. Asana

### What Locus uses today (code)
- Tasks, stories, subtasks, sections, projects, custom fields, webhooks, templates, add user, jobs (`integrations.md` item 9; path counts from grep: `/tasks` 33 call sites, `/stories` 11, `/sections/.../addTask` 7).
- Webhooks are used (`ah/asana-brand.js:1546` to `:1575`).
- Attachments: only an upload from Studio (`ah/studio-ai.js:160`). No attachment is read back, which matches the memory note "no files ever land on cards".

### What Asana has (docs: https://developers.asana.com/reference/rest-api-reference)
Portfolios, Goals, Status updates, Project briefs, Time tracking entries, Allocations, Rules, Task templates, Events, Batch, Audit log, Timesheet approval, Budgets, Rates. "Workload" is not an API of its own; it is built from allocations and task fields.

### Honest read
The plan is to leave Asana (one brand trial the week of Jan 25, full cut in February, gameplan 8.1). So do not build on Asana. Three small things are still worth it because they make the exit cleaner:

| # | What | Which Locus page | Value | Size |
|---|---|---|---|---|
| A1 | **Read attachments on tasks** into the card before the cut (`GET /tasks/{id}/attachments`). | Creative > Ad board card files | Medium. Otherwise files added in Asana are lost when the mirror goes off. Fits `make.md` 4.3 step 15 (copy every old brief once). | S |
| A2 | **Time tracking entries**, if the team logs time there. NOT CONFIRMED that anyone does. | Mobius > Agency economics (today "an estimate from finished tasks", `make.md` 4.3 row 8) | Medium only if used. Ask the team first. | S |
| A3 | **Rules**: Asana has a Rules group in the API and "Rule actions" for apps. GUESS: any rules the team set by hand (auto-assign, move on complete) will silently stop mattering after the cut. List them once so Locus copies the behaviour. | Ad board rules (`make.md` N5) | Low, but avoids a surprise. | S |
| A4 | Portfolios, Goals, Status updates, Allocations. | None | Skip. Locus's All clients view is the portfolio. Building on these is building on a tool we are leaving. | - |

---

## 6. Frame.io

### What Locus uses today (code)
- Projects, folders, files with original media link, children, shares and their assets, users on a project, audit log, remote upload (`ah/frame.js:199` to `:356`).
- No comments call. No webhooks. No version stacks. No custom fields. (Confirmed in `integrations.md` line 302 and by grep today.)
- Files reach a card by an hourly pull that "often grabs the wrong files" (`make.md` 4.4 row 2).

### What Frame gives (docs: https://developer.frame.io/platform/docs/guides/webhooks)
Webhook events: `file.created`, `file.ready`, `file.versioned`, `file.upload.completed`, `comment.created`, `comment.updated`, `comment.completed`, `comment.uncompleted`, `metadata.value.updated`, `share.created`, `share.viewed`, plus project, folder, collection and custom field events. Payloads carry only the id, so one read call follows each. Limit 1,000 events a minute.

| # | What | Which Locus page | Value | Size |
|---|---|---|---|---|
| R1 | **Webhook on `file.upload.completed` and `file.versioned`** instead of the hourly pull. | Ad board. No new page. | High. A file lands on its card in seconds, and Locus knows exactly which file, which ends the wrong-file pulls. | M |
| R2 | **`share.viewed`**: the client opened the review link. | Ad board card and Requests: "Opened by the client Tue 2:14pm, no answer yet" | High for chasing approvals. Today nobody knows if a client looked. Works on the roughly 110 old creator and client links too (`ah/frame.js:20`). | S after R1 |
| R3 | **Comments in, both ways** (`comment.created`, `comment.completed`). The read endpoint for a comment was NOT CONFIRMED today (the V4 reference page returned 404 for me); the webhook proves the object exists. | Ad board card notes | Medium. Only matters until review moves into Locus (planned for January). Worth it if any client keeps using Frame links after that. | M |
| R4 | **Status and custom fields** (`metadata.value.updated`): Frame's "Approved / Needs review" field. | Card column: a file marked Approved in Frame moves the card to Approved | Medium, same caveat as R3. | S after R1 |
| R5 | The three access routes with no screen (`/api/frame/access`, `/audit`, `/project-user`). | Already in the gameplan (7.3: clean-up screen before the Frame cut). | - | - |

Honest read: Frame storage stays through at least Phase 7 (gameplan 8.1), so R1 and R2 pay back for months. R3 and R4 are only worth it if review stays in Frame longer than planned.

---

## 7. Discord

### What Locus uses today (code)
- Builds a server: roles, channels, webhooks, invites, pins, welcome post, VIP role, member lookups, DMs (`pw/discord.js:155` to `:395`, `ah/trybe.js:372` to `:1310`).
- Reads messages for the mascot posts (`pw/discord.js:117`, `:325`, `:381`). Member count (`:375`).
- Not used: scheduled events, threads and forum channels, slash commands, polls, the audit log, onboarding screens. (Grep found none.)

| # | What | Which Locus page | Value | Size |
|---|---|---|---|---|
| D1 | **Scheduled events**: create the Monday creator call as a real Discord event, with repeat, and read who clicked Interested (`POST /guilds/{id}/scheduled-events`, `GET .../users`). Docs: https://docs.discord.com/developers/resources/guild-scheduled-event | Ads > Trybe > the creator meeting block | High for the creator program. Memory (creator-call-format) says the "coming tonight?" post is typed by hand. An event gives creators a phone reminder and gives Locus a head count before the call. Bots cannot set an end count on the repeat (same doc). | S to M |
| D2 | **Activity per creator**: messages and reactions per member, read from the channels Locus already reads. | Creator board: "active in Discord this week" beside each creator | Medium. A creator who went quiet is about to stop posting. GUESS: needs the message content setting on the bot, not checked. | M |
| D3 | **Slash commands** (`/submit`, `/mystats`, `/brief`): a creator asks the bot instead of opening a link. | Creator link data, served in Discord | Medium. Creators live on phones in Discord. GUESS on demand; ask two creators first. | M |
| D4 | **Forum channel per brief**: one thread per open brief, creators post their cut inside it. | Creator board | Low to medium. Tidier than one long channel. | M |
| D5 | **Polls**: "which hook should we film next". | Ads > Trybe | Low. Fun, cheap. | S |
| D6 | The nine routes with no screen. | Already in the gameplan (K11, only if asked). | - | - |

Do D1. It is the only one that removes a weekly manual job.

---

## 8. Google Drive, Calendar, Gmail, Meet, Sheets

### What Locus uses today (code)
- Drive: read, create folder, copy, share, upload (`ah/assets.js:106`, `ah/asana-brand.js:190`). No change notifications.
- Calendar: only the time blocks feature, on Cole's calendar, including a watch (`ah/blocks.js:71`, `:300`). No read of meetings.
- Gmail: send only (`ah/mail.js:47`, `ah/contract.js:195`). Scope is `gmail.send`.
- Sheets: referenced in one file only (`ah/stratmake.js`), not as a data source.
- Meet: nothing.
- The service account has domain-wide delegation (`integrations.md` item 3), so new scopes are a Workspace admin tick, not a client ask.

| # | What | Which Locus page | Value | Size |
|---|---|---|---|---|
| W1 | **Read today's meetings** (`events.list` on each team member's calendar: title, time, attendees, join link). Already M6 in the gameplan. New detail: the watch code already exists for blocks (`ah/blocks.js:300`), so the "push when a meeting moves" part is reuse, not new work. | Meetings > Today; "Next meeting" on each brand's Home and on the client side | High | M (S for the watch part) |
| W2 | **Match meetings to brands by attendee email**, the same list Fireflies needs (`clients-meetings.md` A4). One contact list feeds both. | Brand settings > About > Contacts | High. Stops calls landing on the wrong brand. | S |
| W3 | **Book a meeting from Locus** (`freeBusy` to find open slots, `events.insert` with a Meet link). | Client side: "Book time with us". Replaces Calendly for existing clients. | Medium. See section 12. | M |
| W4 | **Gmail read for client threads** (needs the `gmail.readonly` scope added). Label or sender based: mail from a client contact becomes a Request draft. | Requests | Medium. GUESS: most client talk is Slack, so volume is low. But the clients with no Slack habit (Lucky has no client channel; new Synergy brands) would be covered. Privacy: only read mail from known client contacts, never the whole inbox. Needs Cole's yes. | M |
| W5 | **Gmail bounce and reply check for what Locus sends**: did the onboarding email or agreement bounce, did the client reply. | New client setup; All clients > Logins | Medium. Today a bounced invite looks the same as an ignored one. Same scope as W4. | S after W4 |
| W6 | **Drive change notifications** (`changes.watch`): know the minute a client drops photos in their folder. From my knowledge of the Drive API; not opened today. | Library (Photos); Requests ("Fela added 14 photos") auto-ticks the ask | High for chasing assets. `clients-meetings.md:201` says nothing nudges or notices today. Today Library needs "Check Drive now" by hand (`make.md` M3). | M |
| W7 | **Meet transcripts and Gemini notes** (`conferenceRecords.transcripts`, `smartNotes`). Docs: https://developers.google.com/meet/api/guides/artifacts | Meetings | Low. Only covers Google Meet, and client calls also run on Teams and Zoom (`clients-meetings.md:195`). Fireflies covers all three. Useful only as a backstop when Fireflies missed a Meet call. | M |
| W8 | **Sheets as a live export**: a per-brand sheet Locus keeps filled (daily spend, sales, MER) for clients who want their own spreadsheet. | Reports > Export | Low to medium. The gameplan wants to leave Sheets (8.1). Only if a client asks. | M |

---

## 9. Attentive

### Today
No API call. Ice & Gold's email and SMS channel is blank in Locus (`integrations.md` item 7, problem 4). The gameplan ranks "Attentive, key from Fela" fourth of new integrations.

### What the API actually has (docs: https://docs.attentive.com/llms.txt and https://docs.attentive.com/openapi/reference/overview/)
Groups: Subscribers, Custom Events, eCommerce events, Custom Attributes, Product Catalog, Offers, Segments (open beta), Identity, Privacy, Webhooks, Bulk Operations, a GraphQL beta. Webhook events seen on the page: `sms.subscribed`, `sms.sent`, `sms.message_link_click` (the list was cut off; more exist).

**There is no reporting endpoint.** No campaign list, no revenue per message, no journey performance, no subscriber count. I looked for it in both pages.

### What that means
- The gameplan's "Attentive unlocks Ice & Gold's blank channel" is only half true. The API is built for sending data in (events, attributes, catalog), not for reading results out.
- What Locus can get:
  1. **A send log through webhooks** (`sms.sent`, link clicks, new subscribers): Locus would count sends, clicks and list growth itself from the day the webhook is switched on. No history. Size M. Value medium.
  2. **Revenue through Triple Whale**, as today. That needs Attentive link tracking fixed on Fela's side (`integrations.md` rec 4). Size S. This is still the right first step.
  3. **Push Locus events into Attentive** (Custom Events): for example "giveaway entrant" or "viewed the bundle page" to trigger a journey. Fela asked for cart flows (memory, 11-09). Size M. Value: GUESS, medium, and only if Fela wants Mobius in her Attentive. She runs it herself.
- Recommendation: do 2 now. Do 1 only if Ice & Gold stays and Fela agrees. Do not promise a full Attentive page; the data is not there to read.

---

## 10. Amazon

### Today
No connection. Bonk's Amazon orders are read from Triple Whale by SQL (`ah/worker.js:3401` to `:3425`): orders and revenue by day, nothing else. The client reports use it (memory, 11-16).

### What exists
- **Selling Partner API reports** (docs: https://developer-docs.amazon/sp-api/docs/report-type-values-analytics): Sales and Traffic (sessions, page views, buy box share, conversion per product), Brand Analytics search terms, Search Query Performance, Market Basket, Repeat Purchase. All need the Brand Analytics role, which means the brand must be in Brand Registry.
- **Amazon Ads API**: Sponsored Products, Brands and Display campaigns, spend, sales, search terms. Not opened today; from general knowledge. Needs its own app approval by Amazon.

| # | What | Which Locus page | Value | Size |
|---|---|---|---|---|
| Z1 | **More from Triple Whale first**: product level Amazon sales and refunds from the same `orders_table` Locus already queries. NOT CONFIRMED that line items are there for Amazon rows. | Money > Sales, an Amazon split; Bonk's client report | Medium. No new access. | S to M |
| Z2 | **Sales and Traffic report**: sessions and conversion per product on Amazon. | Money > Site gets an Amazon tab; the "Meta halo on Amazon" check (did Amazon sessions rise when Meta spend rose) | High for Bonk if Amazon is a real share of sales (79 orders, $3,610 in one week, memory 11-16). Likely matters for the Synergy brands too (GUESS: pet products sell heavily on Amazon). | L (app registration, per-seller consent, slow report jobs) |
| Z3 | **Search Query Performance**: what people typed on Amazon, and the brand's share of clicks and buys. | Ads > Search, an Amazon tab; feeds ad angles | Medium. The best free keyword data Amazon gives. Same access as Z2. | M after Z2 |
| Z4 | **Amazon Ads**: spend and sales, so MER includes Amazon ad spend. | Money; All channels | Medium. Only if a brand runs Amazon ads and wants Mobius to see them. Memory says "Google / Amazon people" have their own plans in check-ins, so someone runs it. | L |

Honest read: Z1 now. Z2 to Z4 are a real project (weeks, two Amazon approvals). Start the registration paperwork only if Cole wants Amazon to be a Mobius service; the gameplan parks it under "later".

---

## 11. Higgsfield

### Today (code)
- One provider path: Seedance 2.5 text, image and reference to video (`ah/studio-video.js:224`, `:290` to `:292`).
- Cost estimate before running (`:298` to `:301`), idempotent start (`:336`), status polling by URL (`:342`).
- A 403 is read as "no credits" (`:219`, `:238`). There is no balance read.
- Cole's rules limit this on purpose: no AI people, no AI products, no AI spend without a per-ad plan (memory notes). So the question is efficiency, not more generation.

### What the API has (docs: https://docs.higgsfield.ai/)
Async requests with `request_id`, `status_url`, `cancel_url`; **webhooks** when a job finishes; uploads to their storage; outputs kept at least 7 days; other models (Soul image, Genjutsu motion transfer) and a model catalog. No balance endpoint is documented on the page I read.

| # | What | Which Locus page | Value | Size |
|---|---|---|---|---|
| H1 | **Webhook instead of polling.** | AI ads (Studio) | Low to medium. Fewer wasted calls, results show sooner. | S |
| H2 | **Save every output to R2 the moment it finishes.** Outputs are only promised for 7 days. NOT CONFIRMED whether Locus already copies them; check before anything else. | AI ads | High if it is not done. A paid video that vanishes is money lost. | S |
| H3 | **Cancel button** (`cancel_url`). | AI ads, on a running job | Low. Saves credits on a wrong prompt. | S |
| H4 | **Motion transfer and "ad multiplier" style edits of a real clip** (the catalog has motion transfer; the Higgsfield tools in chat also list reframe, upscale, background removal). These edit real footage and do not invent people, so they fit Cole's rules. | AI ads > "Make versions of this video": 9:16 and 4:5 reframes, upscale to 4K | Medium to high. Memory has a standing rule "4K, no zoom". Upscale and reframe of approved real footage is the safe use. GUESS on which of these the API exposes versus the app only. | M |
| H5 | **Spend guard**: a monthly cap per brand and the plan-first rule in the UI (the estimate exists; show "est. $X, N credits, needs Cole's yes" before Run). | AI ads; Agency economics (`spent_month` already exists, `make.md` 4.1) | High for trust. Puts Cole's rule in the product. | S |

---

## 12. Claude API

### Today (code)
- 21 files call `api.anthropic.com/v1/messages` directly with `fetch` (grep count). 7 use prompt caching (`cache_control`).
- Models named: `claude-sonnet-5-5` 14 times, `claude-opus-5-5` 11, `claude-opus-5` 3, `claude-haiku-5-5` 6, and **Haiku 4.5 ten times** (`ah/assets.js:28`, `ah/checknow.js:29`, `ah/contract.js:115`, `:141`, `ah/creative.js:22`, `ah/market.js:28`, and others).
- Structured output is used well (`output_config.format`, for example `ah/actions.js:222`, `ah/buyerai.js:91`).
- Web search and fetch use the older tool versions (`web_search_20250305`, `web_fetch_20250910`: `ah/research.js:29`, `:30`, `ah/skill.js:28`, `:29`, `ah/market.js:145`).
- Code execution with file output is used for PDFs (`ah/stratmake.js:51`, `:348`).
- Not used anywhere: the Batch API, the Files API for reuse, citations on documents, the memory tool, Managed Agents, token counting. (Grep found no `messages/batches`, no `/v1/files`, no `count_tokens`.)

Prices below are from the Claude API reference bundled with this session (cached 2026-11-03).

| # | What | Where it applies | Value | Size |
|---|---|---|---|---|
| C1 | **Move the ten Haiku 4.5 call sites to Haiku 5.5.** Haiku 4.5 is $1.00 in / $5.00 out per million tokens. Haiku 5.5 is $0.10 / $0.50. Ten times cheaper. | Ad tagging (`ah/creative.js`), photo tagging (`ah/assets.js`), agreements (`ah/contract.js`), the market line (`ah/market.js`), check now (`ah/checknow.js`) | High for cost. Not a blind swap: Haiku 5.5 changes how thinking is set and can break 4.5 code (same reference). Test each one. Tagging runs on every ad and every photo, so this is likely the largest line. GUESS on the dollar size; the Usage and Cost API would give the real number. | S to M |
| C2 | **Batch API for the overnight jobs**: half price, results within a day. | Anything that does not need an answer now: ad and photo tagging, the nightly leak judge (`ah/leaks.js`), the daily buyer pass (`ah/buyerai.js:33`, Opus), social tagging (`ah/social.js`), brief formatting backlog. GUESS on which run on a timer; I did not trace every cron. | High for cost. The buyer pass on Opus is the expensive one. Does not fit jobs a person is waiting on. | M |
| C3 | **Prompt caching on the other 14 files.** The brand brain is already written to be cached (`ah/brain.js:24`). Any call that sends the brain and does not mark it pays full price each time. Cache reads are $0.10 to $0.20 per million against $2 to $4. | Meetings already cache (`ah/meetings.js:184`). Check leaks, buyer AI, call screens, production AI, ideas. | Medium to high. Needs the stable text first and the changing text last. | M |
| C4 | **Newer web search and fetch tools** (`web_search_20260209`, `web_fetch_20260209`): they filter results before the model reads them, so fewer tokens. | Research (`ah/research.js`), skills, market chatter | Medium. One-line change per site on Opus 5 and Sonnet 5.5. Not on Haiku 4.5. | S |
| C5 | **Citations on documents**: Claude answers with the exact quote and where it came from. Note: cannot be combined with structured output. | Ask Locus over meeting transcripts and the onboarding answers: every "we promised X" comes with the quote. Decisions log. | High for trust. This is the "say plainly what is a guess" rule built into the product. The research stream already parses citation events (`ah/research.js:123`). | M |
| C6 | **Files API**: upload a brand's PDF or brand book once and reuse the id, instead of sending it each time. | Brand file, agreements, client reports | Low to medium. | S |
| C7 | **Managed Agents with a schedule**: Anthropic runs the loop on a timer. | The morning buyer read per brand, the weekly report draft, the Monday plan | Medium, and a GUESS. Locus already runs these on Cloudflare cron. The gain is long multi-step jobs that time out in a Worker. It is beta, bills run time, and keeps session history, so it needs Cole's yes. Not urgent. | L |
| C8 | **Memory tool** (`memory_20250818`): Claude keeps notes between runs in a store Locus owns. | The Strategist's memory (`ah/stratmem.js` exists; Locus built its own) | Low. Locus's own memory is fine. Skip. | - |
| C9 | **A cost line per feature** from the Usage and Cost API, or from the `usage` block each call already returns. Some files already price their own calls (`ah/buyerai.js:35`, `ah/ideas.js:90`). | Mobius > Agency economics: "Claude this month: $X. Tagging $A, meetings $B, buyer read $C" | High for an owner. Today the cost is known per meeting and per idea run, nowhere in total. | M |

Do first: C1 and C9 together (measure, then cut), then C2 for the buyer pass.

---

## 13. Tools the agency probably pays for that Locus could replace

Every "probably pays" below is a GUESS from the code and memory notes. I did not see any bill. Confirm against the Mobius Ledger before acting.

| Tool | Evidence it is used | Could Locus replace it | What must exist first | Size | My call |
|---|---|---|---|---|---|
| **Calendly** | `ah/calendly.js`, one event type (`clients-meetings.md` 1i) | Yes, outright. Google Workspace has its own booking pages, and Locus can also build one with `freeBusy` + `events.insert` (W3). | A public "Book your strategy call" page on the onboarding link, writing to Cole's calendar | S to M | Replace. It does one job for new clients only. The gameplan says "stays outside Locus"; I disagree because the calendar read (M6) brings 80% of the code with it. |
| **Asana** | Mirror is on, 47 open tasks | Yes. Already planned for February (gameplan 8.1, `make.md` 4.3). | List view, DM lines, unique card numbers, plus A1 above (attachments) | L | Keep the plan. Add A1. |
| **Frame.io (review)** | Review viewer already built in Locus (`make.md` 4.4 row 1) | Yes for review now. Storage later. | Habit change; R1 and R2 make the months in between better | S (people) | Keep the plan. |
| **An e-sign tool** (DocuSign, PandaDoc or similar) | Locus already drafts, sends and files signed agreements (`ah/contract.js`) | Already replaced. | Nothing | - | Check nobody still pays for one. |
| **A form tool** (Typeform, Jotform) | Locus has the onboarding form and public connect page (`integrations.md` 1a) | Already replaced. | Nothing | - | Same check. |
| **A client reporting tool** (AgencyAnalytics, Whatagraph, Looker Studio) | No sign of one in code. Locus sends weekly reports. | Already replaced, if one is still paid. | Nothing | - | Same check. |
| **A creative analytics tool** (Motion or similar) | No sign of one. Locus has the ad wall, tags, fatigue and video drop-off. | Already replaced, if paid. | Nothing | - | Same check. |
| **Atria** | Connected, read scope (`integrations.md` item 16); memory says keep | Partly. Meta's public Ad Library API covers "what is this competitor running" but not Atria's tags, transcripts or boards. | A Meta Ad Library reader plus Locus's own tagging | L | Keep Atria. The gameplan says do not build a swipe library. Agreed. |
| **Fireflies** | Core of Meetings | No. A bot that joins Meet, Zoom and Teams is its whole value. Meet's own transcripts cover only Meet (W7). | - | - | Keep. Use more of it (section 4). |
| **Loom** (GUESS that the team uses it for walkthroughs) | Not in code | Partly. Locus cannot record a screen, but Fireflies can transcribe an uploaded recording (F8) and Locus can host the file on a card. | F8 | S | Only if Loom is paid and little used. |
| **Zapier or Make** (GUESS) | Not in code. The Fireflies docs list a Zapier integration; no sign Mobius uses it. | Yes. Locus has webhooks for everything a zap would do. | Find the zaps first | S | Check the Ledger. |
| **ScrapeCreators** | `DOWNLOADER_KEY` (`integrations.md` item 21). Used by Social, which the gameplan removes from the menu (`make.md` X1). | If Social goes, most of its use goes. Ideas still use it for teardowns. | Decide on Social first | S | Review the plan size after Social is removed. |
| **Canva** | Push only (`integrations.md` item 17). Memory: statics are made in ChatGPT. | Cannot replace a design tool. But if nobody opens the Canva folders, drop the connection. | Ask the designers | S | Check use. |
| **Triple Whale, Klaviyo, Slack, Discord, Trybe, Clarity, Shopify** | Core | No. | - | - | Keep. |

The useful action here is not a build. It is one hour with the Ledger: list every software charge, and mark each row "Locus does this now", "Locus could by [date]", or "keep".

---

## 14. Ranked: what I would add to the gameplan

Ranked by value over effort. "New" means it is not in gameplan.md or the area reports.

| Rank | Item | Page | Size | New? |
|---|---|---|---|---|
| 1 | F10 Check the Fireflies webhook version and handle V2 events by name | back end | S | New |
| 2 | F1, F3, F4, F5 Ask Fireflies for talk time, its summary, chapters, media links, attendance | Meetings | S | New |
| 3 | C1 + C9 Haiku 4.5 to 5.5 where safe, and a Claude cost line per feature | Agency economics | S to M | New |
| 4 | G6 + G8 Lost impression share column; conversion actions check | Ads > Google; Integrations | S | Named as gaps before, not planned |
| 5 | R1 + R2 Frame webhooks: files land at once, "client opened the link" | Ad board, Requests | M | New |
| 6 | S1 + S2 Channel canvas and bookmarks per client channel | Slack, written by Locus | M | New |
| 7 | G1 + G3 Performance Max asset report; Shopping products | Ads > Google | M | Named as gaps before, not planned |
| 8 | D1 Discord scheduled event for the creator call, with head count | Ads > Trybe | S to M | New |
| 9 | W6 Drive change notifications close the "send us photos" ask by itself | Photos, Requests | M | New |
| 10 | C2 Batch API for the overnight buyer pass and tagging | back end | M | New |
| 11 | H2 + H5 Save Higgsfield outputs at once; spend guard in the UI | AI ads | S | New |
| 12 | Merchant Center feed card | Ads > Google | M | In the gameplan as "later"; I would move it up |
| 13 | W3 Booking page, then drop Calendly | Onboarding link | S to M | New (gameplan says keep Calendly) |
| 14 | C5 Citations on Ask Locus answers about meetings | Ask Locus, Decisions | M | New |
| 15 | T1 then T2 TikTok app, then ad level with video numbers | Ads > TikTok | S, M | T1 known; T2 new detail |

Not worth building: Attentive reporting (no API for it), Slack huddle notes (no API), Slack reminders, Asana portfolios and goals, AskFred, the Claude memory tool, TikTok Shop, Meet transcripts, geo and device splits.

---

## What I could not confirm

- Which Fireflies webhook version Mobius has set, and whether a second read of the same meeting is de-duplicated.
- TikTok Marketing API endpoint names for Spark Ads and ad level video metrics. The docs portal needs a browser session; I used TikTok's help pages and my own knowledge.
- The Frame.io V4 endpoint for reading a comment (the reference page returned 404). The webhook events are confirmed.
- Whether Fireflies media links expire, and whether sentiment and talk-time fields need a paid Fireflies plan. The docs page states no plan limit.
- Whether Slack Lists and channel canvases are on Mobius's Slack plan.
- Whether Higgsfield outputs are already copied to R2 on completion, and whether a balance endpoint exists.
- Whether the lost impression share and conversion action fields return data on every linked account. They are standard fields; I did not run a query.
- Every "probably pays for" in section 13.
- The real Claude spend by feature. All cost claims are from list prices, not from a bill.
- Whether any current brand sells on TikTok Shop, and whether the team logs time in Asana.
