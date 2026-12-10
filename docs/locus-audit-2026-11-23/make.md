# Locus audit: the Make group

Date: 2026-11-23. Read-only. Nothing in the repo, Locus, Meta or Slack was changed.

How to read the tags:
- (code) = read from the code in this worktree.
- (live) = read from Locus today through the read tools.
- UNVERIFIED = I could not confirm it either way.

Paths are relative to the repo root. `profit/` is the front end, `account-health/worker/src/` is the main worker (written `ah/` below), `profit/worker/src/` is the second worker.

## The short version

1. Make is the right group, but the tab names hide what each page does. "Pipeline", "Studio", "Library", "Inspiration", "Brand" are five nouns. None says "ads being made", "make an ad with AI", "our photos", "other brands' ads", "what we know about this brand".
2. No page in Locus shows its purpose line under the title. A style rule hides it on every page (`profit/lx.css:37`) and it sits inside the "..." menu instead. Three Make pages have no text even there: Pipeline, Library, Inspiration (code). (Corrected in verification: the first draft said only three pages lacked the line.)
3. Social is already off for every brand (live: `/api/social/brands` returns `{"on":[]}`). Only Lucky ever used it. Recommendation: remove it from the menu, keep the data, stop the background jobs, and disconnect Lucky's posting accounts so two apps cannot post.
4. Production already runs without Asana. The code has a switch (Asana mirror) and a Locus-only brief path. The switch is still ON (live). What keeps Asana alive is not Production itself, it is seven other features that read Asana (list in section 4).
5. Frame is harder. Locus has upload, versions, notes with drawings, approve, client link. What it lacks is a home for raw footage, creator uploads, and video playback that is not the raw file.
6. A client login can open Studio, the Copy desk, Library, Inspiration and all three Brand views. That includes our internal call sheet ("what to ask on the next call") and AI ad making with no team review (code). This is by an older rule ("a client sees everything") and now clashes with Cole's ask to separate the views.
7. "What is live right now" has three partial answers in three places: Pipeline > Live column, Ads > Launch, Ads > Meta. None is the one page Cole asked for.

---

## 1) Inventory

### 1.1 The rail group

- Make group definition: `profit/index.html:5303`. Tabs: Pipeline (`production`), Studio (`studio`), Library (`library`), Inspiration (`inspo`), Social (`social`), Brand (`answers`). (code)
- Second-level switches under a tab: Studio = Ads / Words (`STUDIO_JOBS`, `profit/index.html:5335`); Social = Feed / Saved / Week (`SOCIAL_JOBS`, `:5318`); Brand = Client answers / Research / Voice (`BRAND_JOBS`, `:5319`). (code)
- The header "Make" button (`.lx-make`, `profit/index.html:6200-6203`) opens the Make panel from any page. (code)

### 1.2 Pipeline (page id `production`)

Files: `profit/production.js` (board), `profit/prodsheet.js` (card sheet, client view, mirror card), `profit/review-ui.js` (review viewer), `profit/v4.js:416-452` (Ideas column), `ah/production.js`, `ah/prodwork.js`, `ah/boardauto.js`, `ah/asana-brand.js`, `ah/framesync.js`.

| Piece | What it shows | Data source | Who | What you can do |
|---|---|---|---|---|
| Board | One card per numbered brief in 7 columns: Brief, Making, Review, Ready, Scheduled, Live, Off (`production.js:29-38`) | `GET /api/production` = a view over table `p_br_batch` (`ah/production.js:4`) | Team | Drag a card, sort, filter by brand and format, collapse a column |
| Ideas column | Up to 9 idea cards in front of Brief: saved Social posts, Refresh calls from Ads, biggest leaks (`v4.js:416-447`) | `/api/social`, `/api/hub/today`, leaks | Team, one brand only | "Brief it" prefills a new brief, "Open" jumps to the source |
| Card face | Picture, brand and number, format pill, one status chip, owner, due date, upload count (`production.js:436-460`) | Same | Team | Click owner, date or format to change it |
| Card menu | Open, Open in Asana, Copy card link, Move to, Assign to, Due date, Format, Send to the client, Launch to Meta, Duplicate as iteration, Delete (`production.js:732-752`) | Same | Team | All of those |
| Bulk bar | Same actions for many selected cards (`production.js:666-692`) | Same | Team | Move, assign, date, send, launch, copy links, delete |
| Filter bar | Brand, format, sort, Archived, Select, and the line "Mirrored to Asana, synced N ago" (`production.js:499-504`) | Same | Team | Filter. The Asana line is read only |
| Archived box | Cards deleted in the last 60 days (`production.js:1004`) | `/api/production/archived` | Team | Put back |
| Previous ads | The Off library: every card whose ads have been off 7 days, with search and Reuse (`production.js:68-100`) | `/api/production/off` | Team | Search, Reuse as a new card |
| New brief window | Brand, the idea in words, owner, due (`production.js:1041-1080`) | `POST /api/production/brief` | Team | Makes the next numbered card. In Asana too while the mirror is on |
| Card sheet: head | Format, title, Stage, Owner, Due, Launch date, Client approval, Asana link, Save (`prodsheet.js:429-452`) | `/api/production/card` | Team (edit), client (read) | Edit all of it |
| Card sheet: Meta strip | "Live since", "Paused day N of 7", "Off since", history per ad, Link ads button (`prodsheet.js:454-470`) | `p_card_ad`, `p_card_event`, Meta spend (`ad_daily`) | Team | Link ads opens a picker of the Meta ads (`prodsheet.js:593-636`) |
| Card sheet: Brief tab | One written page with a toolbar, starting pages (New test, Iteration, Resize or cut, Blank), "Write it with AI", Format, Sizes, "Send the idea to the client", "Original Asana text" (`prodsheet.js:475-491`) | `brief_json` on the card | Team (edit), client (read + approve the idea) | Write, send to client |
| Card sheet: Ads tab | One tile per ad with its newest version, status (Needs review, Changes asked, Approved), Upload, Send to the client, Copy client link, Download all, Launch N to Meta, Approve all, Review all, Compare v1 and v2, Delete version (`prodsheet.js:503-577`) | R2 files, `p_work_file` | Team and client | All of those. Client can approve or ask for changes once sent |
| Card sheet: Comments tab | Comments, change requests, approvals, notes on a version with a time code, "From Asana" comments (`prodsheet.js:579-591`) | `p_work_comment` | Team and client | Post. @Name sends a Slack DM |
| Review viewer | Full screen, versions side by side, draw on the ad, note at a second of a video, Approve (`review-ui.js`) | Same files | Team, client, and anyone with the no-login link | Notes, approve, ask for changes |
| No-login review link | `/api/review/<token>` page for a client with no Locus login (`ah/prodwork.js:27`) | Same | Client | Watch, note, approve |
| Client page | "Needs you" then "Coming up" as a list or a month calendar (`prodsheet.js:980-1028`) | `GET /api/production` returns a different shape for a client | Client | Open an idea or an ad, approve, comment |
| Asana mirror card | On / Off switch, what it does, count of Asana cards not yet in Locus (`prodsheet.js:1034-1059`). Lives in Agency settings > Integrations | `/api/production/mirror` | Team | Turn the mirror off |
| Hourly robot | Moves cards Ready > Scheduled > Live > Off from Meta spend; turns an Asana-written brief into the Locus layout; pulls files from a Frame link on the card (`ah/boardauto.js:1-27`) | Meta, Asana, Frame | Nobody sees it | Nothing. No page shows what it did |

Live facts (live, `production_cards`): Dartee has 36 open cards (1 Making, 1 Review, 6 Ready, 8 Scheduled, 8 Live, 12 Off shown). Yak has 18 (13 in Review, all made today). Files do land on cards now (version counts of 1 to 116 per card). The Asana mirror is ON and 0 Asana cards are missing from Locus.

### 1.3 Studio (page ids `studio` and `copy`)

Files: `profit/studio.js`, `profit/brand.js:2237` (Copy desk), `profit/worker/src/studio.js`, `ah/studio-ai.js`, `ah/studio-video.js`, `ah/studiomake.js`, `ah/voice.js`.

| Piece | What it shows | Data source | Who | What you can do |
|---|---|---|---|---|
| Studio home | Table of batches: name, where it is, approved count, updated. Active / Archived switch. Spend this month chip (`studio.js:752-781`) | `GET /api/studio` (profit worker) | Team and client | New batch, open, archive, restore |
| "How batches work" card | Rules text about Archive and Delete (`studio.js:748-751`) | Static | Everyone | Read |
| More menu | "Make our version of a link or file", "Make a video", "Connections" (`studio.js:779`) | | Team and client | Opens the Make panel, the video maker, the Connections window |
| Connections window | Image AI (OpenAI key), Canva, Higgsfield, Atria (`studio.js:628-643`) | Studio config | Should be Cole only. Shown to anyone who opens the menu | Paste keys, sign in |
| New batch window | Tabs "From Asana" and "Paste" (`studio.js:784-810`) | `GET /api/studio/asana` = open Asana tests | Team | Tick Asana briefs or paste one |
| Batch, 6 steps | Brief, Product, Look, Make, Approve, Launch (`studio.js:862-992`) | Shopify products, Library photos, OpenAI | Team | Plan, make, approve, redo, change with AI, 9:16 version, send to Canva, send to the Pipeline, Launch to Meta |
| Videos card | Higgsfield videos for the brand (`studio.js:1128`) | `/api/studio-ai/videos` | Team | Make, play, download |
| Earlier ads | Ads made before batches existed (`studio.js:2204`) | Same | Team | Open |
| Words (Copy desk) | Write lines in the brand voice for one job; keep or reject each line (`brand.js:2237-2328`) | `/api/voice/staff/desk` | Team and client | Write, keep, reject |

Live facts (live): Yak has 0 batches and $0 spent this month. VetriPaws has at least 12 Studio ads, all made on 2026-11-06, and none newer in what I could read. Other brands UNVERIFIED (the answer is too large to read safely). The memory note "ChatGPT, not Studio" says Cole now makes ads in ChatGPT; the live data fits that.

### 1.4 Library (page id `library`)

Code: `profit/v2.js:3393-3441`, `ah/assets.js`.

- Shows: every image in the brand's Google Drive folder, tagged once by AI (people, setting, shot, products, colours), plus "Made by Locus" looks. (code)
- Data source: `GET /api/assets`; the Drive folder is set in Brand settings > Integrations. (code)
- For: team and client (`brandguard.js:434-436`). (code)
- Do: search in plain words, filter by people and setting, "Check Drive now", open a photo, "Dress with a product", "Use as the ad", "Open in Drive", remove a look. (code)
- Agency view: a card that says "Pick a brand". (code)

### 1.5 Inspiration (page id `inspo`)

Code: `profit/v2.js:2532-2570`, `profit/inspo.js`, `profit/worker/src/inspo.js`, `ah/atria.js`.

- Shows: (a) things saved to Locus for the brand from the Ask bar, the phone share sheet or the bookmarklet, (b) the brand's Atria boards with how many days each ad has run. (code)
- Data source: `GET /api/inspo` and `GET /api/atria/board`. (code)
- For: team and client. (code)
- Do: Save to Locus, "Brief one like it", "Open in Atria", remove an ad from a board. (code)
- Live: Yak has 0 saved items. Other brands UNVERIFIED.

### 1.6 Social (page ids `social`, `socialsaved`, `socialweek`, `socialresults`)

Code: `profit/social.js`, `profit/socialweek.js`, `ah/social.js`, `ah/socialpost.js`.

| Page | What it shows | Do |
|---|---|---|
| Feed | Posts from brands the brand follows on Instagram, TikTok, YouTube; "Breaking out" posts; sounds and hashtags | Follow an account, save a post, tag it, Make ours, get a transcript |
| Saved | Saved posts by tag | Open, Make ours, send on |
| Week | A time grid of the week, a tray of ready content, one caption, account ticks | Drag onto a day, Schedule, Post now, Fill the week |
| Results | Our posts from the last 30 days ranked by views, beside what watched brands usually get | Open a post |
| Brand settings > Social | The on / off switch per brand, connect Instagram, Facebook, TikTok, YouTube, weekly target | Turn on, connect |

- Results is not in the v4 switch (`SOCIAL_JOBS` at `profit/index.html:5318` lists only Feed, Saved, Week), so it has no button in the new menu. (code)
- Background jobs that still run: `socialTick` (pull follows), `socialPostTick` (every 5 minutes, posts anything scheduled), `socialResultsTick`, `socialNudgeTick` (`ah/worker.js:7979, 8117-8122`). (code)

### 1.7 Brand (page ids `answers`, `research`, `voice`; old id `brand`)

Code: `profit/brand.js`.

| Piece | What it shows | Do |
|---|---|---|
| Lead line + completeness strip | "N of M things we should know about the brand are in", chips for each item (`brand.js:655-707`) | Click a chip to jump |
| At a glance strip | Website, Drive, offer, do and never (`brand.js:2330`) | Edit profile |
| Client answers | A one-screen call sheet from the onboarding form, the numbers, every answer step by step, the voice interview transcript, files (`brand.js:1264-1451, 1975, 2369`) | Read. Ask the blanks on a call |
| Research | Per product line: personas, customer quotes, angle ideas, market, mechanism, competitors, website facts (`brand.js:1618-1907`) | Run research, approve drafts, edit, add quotes |
| Voice | Brand voice, "How we write" guide, speaker, the copy skill as a download, and a link to the Copy desk (`brand.js:1214, 2116-2236`) | Build the guide, edit, download the skill |
| All-brands table | Brand, onboarding state, product lines, personas approved, angles, tests; plus "New clients, not in Locus yet" (`brand.js:602-618`) | Click a brand |

The same file also draws Ads > Tests and the test drawer (`brand.js:719-1212`), which is outside this area.

### 1.8 Make panel and the Slack ideas bot

- Make panel (`profit/make.js`): paste a link, a file or an idea; Locus writes the brand's version; four doors out: Organic post, Creators, Ad brief, Studio (`make.js:8`). Engine: `ah/make.js` + `ah/ideas.js`. (code)
- Slack ideas bot (`ah/ideas.js:1-40`): the team drops a link or an idea in a brand's internal Slack channel and tags the bot. It watches the video once, writes a teardown and a draft for each place the idea could go (creator link, Lucky creator app, Asana brief, Studio). It has no page in Locus. Cost per run is stored in `idea_run`. (code)

---

## 2) Per view

### Agency view (all brands)

- Make shows only Pipeline. Reason: only `production` is in `VIEW_BOTH` (`profit/index.html:5415`); Studio, Library, Inspiration, Social, Brand are one-brand pages. (code)
- Pipeline in Agency view = every brand's cards on one board with a brand filter. The Ideas column is off (`production.js:393`). (code)
- Wrong or missing here:
  - There is no all-brands answer to "what is in Review right now" or "what is Ready and not in Meta" except by scanning seven columns. The board has 600+ cards across brands (`ah/production.js:28-29`). (code)
  - The all-brands Brand table (`brand.js:602`) and the all-brands Copy desk picker (`brand.js:595`) look unreachable in the new menu, because opening a one-brand page in Agency view switches the view to a brand (`profit/index.html:5406`). UNVERIFIED in the live app. If so, the one place that lists "which brands have no approved persona" and "new clients not in Locus yet" is dead.

### One brand picked (team)

- Make shows Pipeline, Studio, Library, Inspiration, Brand. Social is hidden because no brand has it on (live). (code + live)
- Pipeline adds the Ideas column. One of its three sources is Social saved posts, which no brand has. Its help line still says "Ideas come from posts you save on Social" and links to a page that is hidden (`v4.js:424`). (code)
- Wrong view items:
  - Studio > Connections (OpenAI key, Canva, Higgsfield, Atria) is agency setup. It sits inside a brand page (`studio.js:628`). Atria is "one connection for every brand" by its own words.
  - "Check Drive now" and the Drive folder setup are split: the button is on Library, the folder is in Brand settings > Integrations.
  - The Asana mirror switch is in Agency settings > Integrations, but the only sign of it on the board is a grey line in the filter bar.

### Client login (one brand, restricted)

- Blocked for clients: only the `AGENCY_TABS` set (`profit/index.html:5386`). None of the Make pages is in it. (code)
- So a client sees: Pipeline (its own client version), Studio, Words, Library, Inspiration, Brand (all three views). Social only if on. (code)
- Pipeline for a client is good: "Needs you" and "Coming up", list or calendar, no board, team shown as "Mobius", no Asana links (`prodsheet.js:980`, `ah/prodwork.js:25-26`). (code)
- Wrong for a client:
  1. Studio. A client can start a batch and make AI ads on Mobius's OpenAI key, capped at $3 a day (`profit/worker/src/brandguard.js:128, 205, 389-404`). Nothing routes those ads through the team. It also breaks Cole's own creative rules (no AI people, no AI products, ChatGPT not Studio) with nobody checking.
  2. Studio > More > Connections shows the key and sign-in setup. The server does refuse the save for a client: client routes are an allow list and `/api/studio/key` and the Canva, Higgsfield and Atria setup routes are not on it (`brandguard.js:389-404`), so the client gets a 403. Still, the window should not be offered at all. (Verified from code; was UNVERIFIED.)
  3. New batch offers "From Asana" (`studio.js:789`). The route is on the client allow list (`brandguard.js:391`), so a client does see the brand's open briefs by number and title under an "Asana" label. The list is the board's own cards, so nothing leaks from Asana itself, but the client sees unfinished team briefs and the word Asana.
  4. Brand > Client answers shows our call sheet and "what to ask on the next call" (`profit/index.html:3284`). That is our prep, shown to the person we are prepping for. The tab is also named "Client answers" while the client reads it.
  5. Brand > Research shows unapproved AI drafts of personas and angles (`brand.js:1586`). A client may read a draft as our view.
  6. Library "Dress with a product" spends money per click (about 12 cents, `v2.js:3429`) and "Remove from the library" is open to a client (`brandguard.js:436`).
  7. Inspiration "Remove" takes an ad off our Atria board. The button is hidden for a client in the page (`v2.js:2561`), good.
- Missing for a client: a plain "your ads that are live now" page with pictures. Pipeline "Coming up" lists Live cards but a card is a batch of up to 116 files, not an ad.

---

## 3) Problems

### 3.1 Labels that confuse

| Label now | Why it confuses | Evidence |
|---|---|---|
| Make | Reads as a verb with no object. Holds making, storing, research and the brand file | `profit/index.html:5303` |
| Pipeline | The team page title is "Pipeline: brand" (the page head swaps the word "Production" for "Pipeline", `profit/index.html:3812`), the tab and crumb say "Pipeline". But the client page title says "Production" (`prodsheet.js:984-999`), the code, the routes and the Slack links say Production, and the settings card says "Asana mirror for Production". Two names on screen for one page, team vs client. (Corrected: the first draft said the team title was "Production".) | code |
| Studio | Does not say AI. Old crumb called it "AI ads" (`profit/index.html:3761`), which was clearer | code |
| Studio > Ads / Words | "Ads" under Studio collides with the Ads rail group. "Words" hides the Copy desk. The page title says "Copy desk" (`brand.js:587`) | code |
| Library | Library of what. It is photos only, from Drive only | `v2.js:3391` |
| Inspiration | Fine, but it holds two different things: our saves and Atria boards | `v2.js:2538` |
| Brand | Sits in Make but is a reference file, not a making step. "Client answers" reads wrong for a client | `profit/index.html:5319` |
| Brief (column) vs Daily Brief (report) vs the brief (the page on a card) | Three meanings of one word | code |
| Review (column) vs Site reviews vs Reviews as an ad test type | Three meanings | code |
| Ready vs Scheduled vs Launch | "Ready" = approved, not in Meta. "Scheduled" = in Meta, not spending. "Launch" is also a tab in Ads. A new person cannot tell which page launches | `production.js:33-35` |
| Off | The column is also "the library" and "Previous ads" (`production.js:36, 471`). Three names |  code |
| "Mirrored to Asana, synced 12 min ago" | Tells the team Asana is still the source, on the page meant to replace it | `production.js:502` |

### 3.2 Missing purpose lines

- Every page: the purpose line is drawn (`profit/index.html:3824`) and then hidden by `profit/lx.css:37` (`.ph > div > .ph-sub{display:none}`, comment: "the lecture moved into the '...' menu"). Brand also strips it in code (`brand.js:569`). So no page says what it is for unless you open "...". This is the direct cause of Cole's "pages do not say what they are for". (code)
- `TAB_PURPOSE` (`profit/index.html:3648-3697`) has no entry for `production`, `library` or `inspo`, so those three have nothing even inside "...". Library does print its own lead sentence ("N images from the brand's Drive", `v2.js:3405`); Pipeline and Inspiration print none. (code)
- Studio's line says "then it goes to Canva" (`:3687`). Canva is optional now and Launch to Meta is the real last step. Stale. (code)
- Pipeline's help and the "when / todo" text still say five columns "Brief, Making, Review, Ready, Live" and "each card is a numbered brief, mirrored to Asana" (`:3341`, `:5037`). The board has seven columns since 2026-11-11. Stale. (code)
- Season's line says "the briefs themselves stay in Asana" (`:3677`). Works against the goal. (code)

### 3.3 Duplicates

| Thing | Where it lives twice | Note |
|---|---|---|
| What is ready to launch | Pipeline > Ready column, and Ads > Launch ("what is ready to go into Meta, what is scheduled and what went out", `profit/index.html:3662`) | Two lists of the same cards |
| What is live | Pipeline > Live column, Ads > Launch, Ads > Meta > Ads, Ads > Updates | Four partial answers |
| Ideas for the next ad | Pipeline Ideas column, Inspiration, Social Saved, the Make panel, the Slack ideas bot, My work > Brainstorm, Ads > Tests "Have we tested this" | Seven doors in, no single list |
| Writing a brief | Pipeline New brief, card "Write it with AI", Studio step 1, Make panel "Ad brief", Inspiration "Brief one like it", Meetings (approved calls make briefs), the Slack bot | Seven ways. Good that all land on the board, but Studio step 1 keeps its own copy of the brief |
| Approve an ad | Studio step 5 (Approve) and Pipeline card (Approve) | An ad approved in Studio still has to be sent to the Pipeline and can be approved again |
| Photos | Library (Drive), card files (R2), Studio references, Inspiration saves | Four stores, one search (Library) that sees only Drive |
| Launch to Meta | Studio step 6, Pipeline card, Pipeline bulk bar, Ads > Launch | Four buttons |
| The brand file | Make > Brand, Brand settings, Money > Goals | "Test rules live in Settings" note at `brand.js:15` shows the split |

### 3.4 Pages that are too long

- Brand. One page stacks: lead line, completeness strip, glance strip, the view switch, then a long body. Research alone has seven sections per product line. The switch (Client answers / Research / Voice) already exists; the fix is to move the completeness strip to a small "What is missing" chip and give Research its own left list (Personas, Quotes, Angles, Market, Competitors, Website) so one section shows at a time.
- Studio batch. Already one step on screen at a time. Fine.
- Studio home. The "How batches work" rules card sits on the page every time (`studio.js:748`). Move it behind a "?" link.
- Pipeline. Seven columns plus Ideas = eight. On a laptop that is a sideways scroll. Split by job with a switch at the top: "Making" (Ideas, Brief, Making, Review), "Launching" (Ready, Scheduled), "Running" (Live, Off). The data and cards stay the same.
- Card sheet > Ads tab. A card with 116 versions (live: Dartee #395) is one long grid. Needs paging or "show approved only" as the default once a card is past Review.
- Social Feed. Not worth fixing if Social leaves.

### 3.5 Dead or half-built

1. Social: off for every brand (live). Results has no button in the new menu (code). See 3.8.
2. The Ideas column's Social source is dead; its help line points at a hidden page (`v4.js:424`). (code)
3. The Make panel's "Organic post" door puts the item on the Social Week tray and makes a "Film task for Ravo" (`make.js:8`). With Social gone the tray is nowhere to be seen. (code)
4. The all-brands Brand table and all-brands Copy desk picker: likely unreachable. UNVERIFIED.
5. Studio "From Asana": the label is wrong, the data is fine. The route reads `p_br_batch` rows in stage idea or production (`profit/worker/src/studio.js:852-855`), which is the same table as the Pipeline cards. Locus-only briefs (`localBrief`) land there too, so the list does not go empty when the mirror goes off. Only the words say Asana ("From Asana", "Open tests in Asana", "No open Asana tests"). (Corrected: the first draft said it read Asana and would go empty.) (code)
6. Studio "Send to Canva" plus `asana-note` and `asana-attach` routes (`ah/studio-ai.js`): the old hand-off path. Live use UNVERIFIED.
7. Role filter: `ROLE_TABS` (`profit/index.html:3784`) still lists `brand`, `copy`, `amb`, ids that are no longer tabs. Comment at `:3778` says the role chips are gone. Dead config. (code)
8. The Slack ideas bot has no page. Its runs, costs and drafts cannot be seen in Locus. (code)
9. Old rail button `#railSocial` (`profit/index.html:2341`) is still in the page for the old menu. (code)

### 3.6 Bugs and data smells

| # | What | Evidence |
|---|---|---|
| 1 | Cards in Live with 0 files. Dartee #375 and #373 are Live with `versions: 0`. The ad runs in Meta but Locus has no copy of it | live |
| 2 | Wrong format tags. Dartee #368 "Keep Your Round Flowing (static)" is tagged Video. #432 and #428 both "Gifting", one Static one Video, same title | live |
| 3 | Same title on many cards: "Gifting" x3, "Christmas" x3, "Early Bird Sale" x2 on Dartee. Titles came from Asana task names. The number is the only way to tell them apart | live |
| 4 | Late flags on cards that are done. Dartee #420, #407, #396, #395 are in Scheduled (already in Meta) and still show late. So do six Off cards (#387, #401, #371, #404, #372, #380). Cause found: the rule skips only `ready`, `live` and `done` (`ah/production.js:64`). `scheduled` is missing and the Off column is named `off`, not `done`, so neither is skipped. One-line fix | live + code |
| 5 | No owner on 9 of 36 Dartee cards and 16 of 18 Yak cards. Cards made by Claude or by hand skip the owner. Team scorecard and "My work" then miss them | live |
| 6 | Yak #2 is in Scheduled with 22 open notes. Notes were never closed when it was approved and launched | live |
| 7 | Social result pulls fail every day on old Lucky stories: `pull_error: "Unsupported get request"` on about 40 posts, retried daily until 30 days pass | live |
| 8 | Social tray lists other brands' reference clips as source "creator" ready to post (Bonk tray: 38 "inspiration" clips from Bad Birdie, Melin and others). If Social came back on, "Fill the week" could schedule another brand's video | live. Whether Fill excludes them is UNVERIFIED |
| 9 | `socialPostTick` posts any row with status scheduled. It does not check that the brand's Social is on (`ah/socialpost.js:482-491`). Turning Social off does not stop a scheduled post | code |
| 10 | Purpose text and guide say 5 columns, board has 7 | code |
| 11 | Not a bug. The old crumb "Clients / Production" (`profit/index.html:3754`) is overwritten by "Make / Pipeline" (`:3769`) whenever the new menu is on, and the new menu is on unless someone sets `pf_v4=0` by hand (`:2476`). The old entry is dead text only | code |
| 12 | Version files are deleted 60 days after an ad goes live, all but the last (`ah/prodwork.js:21`, `pruneFiles`). Nobody is told. If Frame is cut, that was the only other copy | code |

### 3.7 Empty states

- Good: every Pipeline column has its own line (`production.js:472`). Studio has "No batches yet". Library has "No images yet" with what to press.
- Weak: Pipeline's "No briefs yet. Add one." does not say where ideas come from. Inspiration with no Atria board says "Make a board for this brand in Atria", which sends the person out of Locus. Library with no Drive folder says to go to Brand settings but has no button to it. Studio's empty line says "reads a brief from Asana".

### 3.8 Social: remove, hide, or keep

Live check, read only:

| Brand | Social on | Accounts connected | Posts in Locus | Follows / saved |
|---|---|---|---|---|
| Lucky Golf | No | Instagram live, Facebook live, TikTok draft mode, YouTube draft mode (connected Oct 20 to 24) | About 45: 1 giveaway post (Oct 27: 4,643 views, 347 likes, 478 comments), about 40 highlight stories (Oct 25 to 26), 2 cancelled drafts, 1 draft dated Nov 11 that never went out | UNVERIFIED (not read, size) |
| Grunk | No | None | 0 | 0 follows, 0 posts |
| Dartee | No | None | 0 | 0 follows, 0 posts |
| Bonk | No | None | 0 | Tray holds only auto items (creator link clips, ad stills) |
| Ice & Gold, Yak, VetriPaws, Party Patch, SpeedIn | No | None (checked each: `/api/social/accounts` returns all four null) | 0 | UNVERIFIED for follows |
| Dental Fresh, Veterinary Formula, The Golf Sock | No (not in the on list) | UNVERIFIED (not read) | UNVERIFIED | UNVERIFIED |

Locus has 12 active brands (live, `locus_brands`), not 8. Lucky's week (Nov 23 to 29) holds 0 posts, so nothing is waiting to post from Locus (live, `/api/social/week`).

`/api/social/brands` returns `{"on":[]}`. So no brand has the tab today, Lucky included. Nothing has been posted from Locus since Oct 27.

Recommendation: remove Social from the menu, do not delete the data.

1. Take `social` out of the Make tab list and drop the three sub pages from search. (S)
2. Stop the four background jobs, or gate each on `social_brand` (today only two of four check it). This also stops the daily failing pulls. (S)
3. Disconnect Lucky's Instagram, Facebook, TikTok and YouTube in Locus once the Lucky Golf HQ app is confirmed as the poster. Two apps holding posting rights is how a double post happens. Cole's yes needed, this changes a connection. (S)
4. Keep the tables and the R2 files. The one draft and the results history cost nothing.
5. Rewire the three things that lean on Social: the Ideas column source, the Make panel's "Organic post" door, the "Make ours" entry. Point saved references at Inspiration instead. (M)
6. Keep `ah/social.js` transcript and download helpers. The ideas bot and Make use the same scraper. (none)

Why not "hide per brand": that is what exists today and it left a dead menu item, dead links and live cron jobs. Why not "keep": zero brands use it and Cole has moved it.

---

## 4) Data we have but do not show, and work still done outside Locus

### 4.1 Data in Locus with no page

| Data | Where it is | Where it should show |
|---|---|---|
| Dated history per ad: launched, paused, resumed, off, with ad set | `p_card_event`, `p_card_ad` (`ah/boardauto.js:12`). Shown only folded inside a card | A "Live now" page: every running ad with its picture, card number, ad set, days live, spend |
| What the hourly robot did (moved 3 cards to Live, pulled 12 files from Frame, formatted 2 briefs) | Returned by the tick, not kept on a page | A small "What Locus did" log on Pipeline |
| Time in each column | `since` on every card (live) | Days in Review, days Ready and not launched, per brand. This is the agency's real bottleneck number |
| Who approved, when, and how many rounds of changes | `p_work_comment` kinds `approval` and `change_request` | Per designer and per client: rounds per ad, days to approve |
| Results per card after it runs | `verdict` on Off cards (live: "loser" on four Dartee cards) | On the Brief of the next iteration: "the last version lost, here is why" |
| Ideas bot runs: teardown, draft, cost | `idea_run`, `idea_media`, `idea_thread` (`ah/ideas.js`) | An Ideas list in Locus, so Slack is not the only place |
| Studio spend per brand per month | `spent_month` (live) | Agency economics |
| Library tags: which product has few lifestyle photos | `ah/assets.js` tags | A "what to shoot next" line on Library |
| Onboarding completeness per brand | `completeness()` in `brand.js:655` | Agency view, one row per brand |
| Client approvals waiting | `needs_client` on cards | Agency view: "5 things wait on clients, oldest 6 days" |
| Atria days-running per saved ad | `v2.js:2559` | Sort Inspiration by longest running |
| Social results history for Lucky | `social_post_out.results` | Nowhere now. Hand to the HQ app or leave |

### 4.2 Work still done outside Locus

| Step | Tool used today | Evidence |
|---|---|---|
| Writing and reading briefs | Asana ("the team still works in Asana", `ah/boardauto.js:19`) | code, and live titles are Asana task names with emoji |
| Making static ads | ChatGPT (memory note "ChatGPT, not Studio"), Canva | memory + live (Yak: 18 cards, 0 Studio batches) |
| Editing video | Editor's own tools, files in Frame | code (`ah/framesync.js`) |
| Storing raw footage and creator clips | Frame, Google Drive | code |
| Creator video review links | Frame shares (about 110 links at one point, `ah/frame.js:20-23`) | code |
| Photos | Google Drive (Library only reads it) | code |
| Reference ads | Atria | code |
| Building campaigns and ad sets | Ads Manager. Locus cannot create a campaign (memory: Grunk Racing built by hand) | memory |
| Scheduling organic posts | Lucky Golf HQ app | Cole |
| Dropping an idea | Slack (ideas bot) | code |
| Team workload and time | Asana | `profit/index.html:3672` |

### 4.3 Asana: every step that still depends on it, and what Locus needs to cut it

The mirror is ON (live). Turning it off stops all Production writes to Asana and the hourly sync (`ah/prodwork.js:28`, `prodsheet.js:1044`). Production then runs on Locus alone: new briefs use `localBrief` (`ah/production.js:188-189`), moves, comments and saves skip Asana.

| # | Step that still uses Asana | Evidence | What must exist in Locus to cut it | Size |
|---|---|---|---|---|
| 1 | The team writes briefs in Asana; Locus reads them hourly and re-lays them out | `ah/boardauto.js:19-21`, `ah/asana-brand.js` syncTasks | Nothing new. The brief page, templates and "Write it with AI" exist. This is a habit change: a date after which briefs are written on the card | S (people) |
| 2 | Card numbers. A new brief takes "the next number" from the brand's Asana project while the mirror is on | `production.js:1048`, `ah/meetings.js:315` makeBrief | Checked: `localBrief` takes the brand's highest number in `p_br_batch` plus one (`ah/production.js:381-382`), so it continues the same run. One gap: two briefs made in the same second can get the same number (no lock, no unique index seen). Add a unique index on (brand, number) | S |
| 3 | Column moves, comments, owner, due date, title are copied both ways | `ah/production.js:114-140, 236-248`, `ah/prodwork.js:914, 1026` | Nothing. Stops with the mirror |
| 4 | Off cards complete the Asana task | `ah/boardauto.js:286-302` | Nothing. Stops with the mirror |
| 5 | Studio "New batch > From Asana" | `studio.js:786`, route `/api/studio/asana` | Already reads Pipeline cards (`p_br_batch`). Only rename the tab and its three lines of text to "From the board" | S (words only) |
| 6 | Test results. The buyer's Winner / Keep / Loser is written to the Asana task, and "Tests file themselves from Asana" | `brand.js:790, 919-1007`, routes `/api/brand-asana/result`, `/sync`, `/tag` | Tests read cards (`p_br_batch` is already the same table). Remove the Asana write and the "Connect to Asana" card on Tests | M |
| 7 | Team workload: "every open Asana task due this week or overdue, by person" | `/api/agency/workload`, `profit/agency.js` (20 Asana mentions) | Read Locus Tasks + Pipeline cards by owner and due date instead | M |
| 8 | Agency economics: team time is "an estimate from finished Asana tasks" | `profit/index.html:3671` | Count finished Locus cards and tasks per person | M |
| 9 | Calendar: "Make the Asana tasks for a new date; the countdown ticks itself from Asana" | `profit/index.html:3277`, `profit/calendar.js` (18 mentions) | Make Locus tasks and cards from a date; tick the countdown from card columns | M |
| 10 | Command center and the Morning card: "4 Asana tasks overdue", stuck per brand | `/api/command/work`, `profit/command.js`, `v4.js:352` | Same counts from Locus cards and tasks | S |
| 11 | New client setup makes an Asana project from a template and posts the onboarding link on its "Start here" task | `profit/newclient.js:97, 112, 145`, `brand.js:613-615` | Make the brand's board and starter cards in Locus; send the onboarding link by email or Slack | M |
| 12 | Products > Drops: design cards live in Asana | `profit/supply.js` (30 mentions), `profit/index.html:3695` | A Drops board in Locus, or leave Drops on Asana as the one exception. Only matters for brands that design products | L |
| 13 | Meetings: approved calls send briefs to "Production and Asana"; Monday agenda says "add new items straight into Asana" | `profit/index.html:3339, 3343` | Stops with the mirror; fix the words | S |
| 14 | Client meeting screen and the strategist assistant read Asana | `profit/callscreen.js` (8), `ah/strategist.js` (74) | Point their tools at cards and tasks | M |
| 15 | Old cards open with "Original Asana text" and a first-open read from Asana | `prodsheet.js:490`, `ah/prodwork.js:780` | Run one pass that copies every old Asana brief onto its card before the switch, then the read is not needed | S |
| 16 | Notifications. Today a designer sees new work in Asana's inbox | not in code | A Locus "assigned to you" Slack DM on assign and on due date. @mentions already DM (`ah/prodwork.js:17`). My work already lists cards due | S |
| 17 | Views Asana gives that the board does not: my tasks across brands, a list view, subtasks, dependencies, recurring tasks | not in code | My work covers "mine". A list view of the board (sortable table) is the main gap. Subtasks: the per-ad tiles on a card cover most of it | M |

Order to do it: 15, 2, 5, 16 first. Then switch the mirror off for one brand as a trial. The main switch is global (`settings.asanaMirror`). A per-brand pause already exists on the server (`POST /api/brand-asana/pause`, `ah/asana-brand.js:1696`; it stops that brand's hourly read from Asana) but it has no button in Locus and it does not stop Locus writing to Asana for that brand. So the trial needs a button plus the write side gated on the same flag: S. Then 6, 7, 8, 9, 10, 13, 14. Then 11. Leave 12 last.

### 4.4 Frame: every step that still depends on it, and what Locus needs to cut it

| # | Step that still uses Frame | Evidence | What Locus has | What is missing | Size |
|---|---|---|---|---|---|
| 1 | Review of finished ads with drawings and time-coded notes | `review-ui.js:1` "Full screen, like Frame" | Done: versions, compare, draw, note at a second, approve, ask for changes, no-login link | Nothing | none |
| 2 | Finished files reach a card from a Frame link in the brief (hourly pull) | `ah/boardauto.js:22-24, 562-704` | Direct upload on the card, any size, in parts (`prodsheet.js:322`) | The editor and designer must upload to the card, not to Frame. Habit change. Memory notes say the Frame pull often grabs the wrong files, so this removes a bug source too | S (people) |
| 3 | Keeping Frame folders in step when a version is deleted or replaced | `ah/framesync.js:1-22` | Runs on every upload and delete | Becomes dead code once nobody downloads from Frame. Remove it then | S |
| 4 | Raw footage and b-roll storage ("Clips/B-Roll" folder per client) | `ah/frame.js:16-17` | Nothing. Library reads Drive images only | A Footage area per brand: big video upload, folders, tags, search. Or decide raw footage lives in Google Drive and make Library read video from Drive | L (new) or M (Drive video) |
| 5 | Creator videos and their review links | `ah/trybe.js:23, 1062`, memory "Frame review links, never delete" | The creator board (Trybe) | Creator upload straight into Locus (a public upload link per creator), and review on the same viewer. Old Frame links must keep working, so the Frame projects stay, read only | L |
| 6 | Video playback. Frame makes small streaming copies. Locus serves the raw file from R2 (`ah/prodwork.js:714`) | code | Plays MP4 that browsers can play (`playable(mime)`) | Half built already. On upload, a video that is not MP4 or WebM (a .mov) is sent to Cloudflare Stream and its MP4 copy is saved as `play_url` (`ah/prodwork.js:1182-1207`), but only when the worker has `CF_ACCOUNT_ID` and `CF_STREAM_TOKEN`. Whether those two secrets are set is UNVERIFIED. A big MP4 master still plays as the raw file. To finish: confirm the secrets, and send large MP4s through the same step | S to M |
| 7 | Launching a video that only lives in Frame straight into Meta | `ah/metawrite.js:483-538` `frame_file` | Launch from a card file already works | Nothing once files are on cards | none |
| 8 | New client setup makes a Frame project with two folders and adds the team | `profit/newclient.js:18, 26, 97`, `ah/frame.js:14-17` | | Drop the step when 4 and 5 are done | S |
| 9 | The assistant's Frame tools (list, share link, make folder, move) | `ah/stratmake.js:508-640` | | Drop when Frame is cut | S |
| 10 | Long-term archive. Locus deletes all but the last version 60 days after an ad goes live | `ah/prodwork.js:21` | | Decide the keep rule before Frame stops being the backup. Suggest: keep every approved version forever, prune only unapproved ones | S |
| 11 | Download of the master by the media buyer or the client | `prodsheet.js:548` Download, Download all | Done | Nothing | none |
| 12 | Working files (Premiere, Photoshop, Figma) | not in code | | Out of scope for Locus. Stay in Drive | none |

Bottom line on Frame: review can leave Frame today. Storage of raw and creator footage cannot until 4, 5 and 6 exist. Never delete the old Frame projects; the review links die with them (`ah/frame.js:20-23`).

---

## 5) Recommendations

Sizes: S = under a day, M = a few days, L = a week or more.

### Rename

| # | Change | Reason | Size |
|---|---|---|---|
| R1 | Group "Make" to "Creative" | A noun that matches what the team calls the work. Ads = running them, Creative = making them | S |
| R2 | "Pipeline" to "Ad board" everywhere (tab, title, crumb, client page, Slack links) | One name. Today it is Pipeline, Production, Work > Production | S |
| R3 | "Studio" to "AI ads", its switch "Ads / Words" to "Pictures / Copy" | Says what it does and stops the clash with the Ads group | S |
| R4 | "Library" to "Photos" (or "Photos and footage" after F4) | It only holds photos | S |
| R5 | "Inspiration" to "Reference ads" | Says whose ads these are | S |
| R6 | "Brand" to "Brand file"; "Client answers" to "Onboarding" | Not a making step, and the client reads the label | S |
| R7 | Columns: "Ready" to "Approved", "Scheduled" to "In Meta, not started", "Off" to "Stopped" | Each says the state, not a guess | S |
| R8 | Add purpose lines for Ad board, Photos, Reference ads; fix the stale ones (5 columns, Canva, "briefs stay in Asana") | Three pages open with no line today | S |

### Move

| # | Change | Reason | Size |
|---|---|---|---|
| M1 | Studio > Connections to Agency settings > Integrations | Agency setup, one per agency | S |
| M2 | Brand file out of Creative into the brand's own area (next to Brand settings) | It is what we know, not what we make. Link to it from the brief page | S |
| M3 | "Check Drive now" and the Drive folder picker onto one screen | Setup is split across two places | S |
| M4 | "How batches work" card behind a help link | It is on the page every visit | S |

### Merge

| # | Change | Reason | Size |
|---|---|---|---|
| G1 | Ads > Launch into the Ad board as its "Launching" view | Same cards, two pages | M |
| G2 | One Ideas list: Ideas column, Reference ads saves, ideas bot drafts, Brainstorm saves | Seven doors in, one list out | M |
| G3 | One approval: an ad approved in AI ads lands on its card already approved | Double approval today | S |
| G4 | Photos, card files and reference saves under one search | Four stores, one search that sees one | M |

### Split

| # | Change | Reason | Size |
|---|---|---|---|
| S1 | Ad board into three views by a switch: Making (Ideas, Brief, Making, Review), Launching (Approved, In Meta), Running (Live, Stopped) | Eight columns do not fit a laptop. Each view is one person's job: designer, buyer, strategist | M |
| S2 | Research into a left list with one section on screen | Seven sections per product line on one scroll | M |
| S3 | Agency view of the board: a "Needs someone" strip on top (in Review over 2 days, Approved and not in Meta, waiting on a client, no owner, late) | Agency view should answer "what is stuck", not show 600 cards | M |

### Remove

| # | Change | Reason | Size |
|---|---|---|---|
| X1 | Social from the menu; stop its four jobs; disconnect Lucky's accounts after Cole's yes; keep the data | Zero brands use it (live). See 3.8 | S |
| X2 | Client access to AI ads, Copy, the Onboarding call sheet and Research drafts. Keep for a client: Ad board (client version), Photos, approved personas and voice as read only | Internal prep and unreviewed AI output should not be in a client login. Add the tabs to `AGENCY_TABS` and the routes in `brandguard.js` | S |
| X3 | "From Asana" in New batch, the Asana line in the board's filter bar, "Open in Asana" on cards, once the mirror is off | Signals that Asana is still home | S |
| X4 | Dead config: `ROLE_TABS`, `#railSocial`, old crumbs | Noise for the next person in the code | S |
| X5 | "Late" on cards that are already in Meta | A launched card is not late | S |
| X6 | The Frame sync code and Frame steps in New client, after F4 to F6 | Dead once Frame is cut | S |

### Build new

| # | Change | Reason | Size |
|---|---|---|---|
| N1 | "Live now": one page per brand of every ad running in Meta today, with its picture, card number, ad set, days live, spend and Triple Whale sales. Same page for team and client (client without spend if wanted) | Cole's ask. The data is already in `p_card_ad`, `p_card_event` and the ad wall | M |
| N2 | A list view of the board (sortable table: number, title, owner, due, column, days in column) | The main thing Asana has that the board lacks | M |
| N3 | Per-brand Asana mirror switch, then the cut-over steps in 4.3 | The switch is all-or-nothing today | S, then M |
| N4 | "Assigned to you" and "due tomorrow" Slack DMs from cards | Replaces the Asana inbox | S |
| N5 | Card hygiene pass and rules: owner required, title cannot repeat inside a brand, format read from the files, open notes closed on approve, a Live card with 0 files flagged | Live data shows all five problems | M |
| N6 | Footage: big video upload per brand, folders, tags; or Library reads video from Drive | Needed to cut Frame for raw footage | L or M |
| N7 | Creator upload link into Locus, reviewed on the same viewer | Needed to cut Frame for creators | L |
| N8 | Preview copies of video on upload | 4K masters will not play from R2 in a browser | M |
| N9 | "What Locus did" log on the board (cards moved by Meta, files pulled, briefs formatted) | The robot acts every hour and nobody can see it | S |
| N10 | Bottleneck numbers: days in Review, days Approved before launch, rounds of changes, per brand and per person | The data exists (`since`, comments). This is what an agency owner looks at. WelLTV-style: one number per stage | M |
| N11 | An Ideas page for the Slack bot's runs, with cost | The bot has no screen | M |
| N12 | Keep rule for files: keep every approved version, prune only unapproved | Today all but the last are deleted at 60 days, and Frame will no longer be the backup | S |

### Suggested order

1. X1 (Social out), X2 (client access), R8 (purpose lines), X5. All small, all fix something Cole named.
2. R1 to R7 as one naming pass, with redirects for old links.
3. N1 Live now, S1 board views, S3 agency strip.
4. N3 + N4 + 4.3 steps 15, 2, 5: start the Asana cut with one brand.
5. N5 hygiene, G1, G3.
6. Frame: people upload to cards now (4.4 step 2), then N8, N6, N7.

---

## Verification

A second pass on 2026-11-23. Each claim was checked against the code in this worktree, and live claims were re-read with the read tools. Nothing was changed anywhere. Wrong statements above were fixed in place and are marked "Corrected".

### Confirmed

| Claim | Verdict | Proof |
|---|---|---|
| Make group holds Pipeline, Studio, Library, Inspiration, Social, Brand | CONFIRMED (code) | `profit/index.html:5303` |
| Agency view shows only Pipeline under Make | CONFIRMED (code) | only `production` is in `VIEW_BOTH` (`:5415`); the rest are one-brand pages |
| All-brands Brand table and all-brands Copy desk picker cannot be reached | CONFIRMED (code), was UNVERIFIED | `show()` switches to the last brand before any one-brand page draws (`:5813-5822`), so `renderAll` and `renderCopyAll` (`brand.js:595, 602`) never run for the team. Not clicked in the live app |
| Social is off for every brand | CONFIRMED (live) | `/api/social/brands` returns `{"on":[]}` |
| Lucky has four accounts still connected | CONFIRMED (live) | Instagram and Facebook live, TikTok and YouTube draft mode, connected Oct 20 to 24 |
| Social tab is hidden when the brand has it off | CONFIRMED (code) | `profit/index.html:5874` |
| Social Results has no button in the new menu | CONFIRMED (code) | `SOCIAL_JOBS` (`:5318`) lists Feed, Saved, Week. The page id still opens by link |
| Ideas column reads Social, Refresh calls, leaks; help line names Social | CONFIRMED (code) | `v4.js:424, 437-441`. Small fix: the Social link is not dead, it opens the Social page for the team even when Social is off |
| `socialPostTick` posts any scheduled row without checking the brand is on | CONFIRMED (code) | `ah/socialpost.js:482-494`. Results pull has no check either (`:545-548`). Only the follow pull and the nudge join `social_brand` |
| Asana mirror is ON, 0 cards missing | CONFIRMED (live) | `/api/production/mirror` returns `on: true, missing: [], total: 0` |
| Mirror off stops Asana writes; briefs fall back to `localBrief` | CONFIRMED (code) | `ah/production.js:189, 237, 262, 350, 365`; `ah/prodwork.js:780, 834, 914, 1026` |
| A client can open Studio, Words, Library, Inspiration, Brand | CONFIRMED (code) | none is in `AGENCY_TABS` (`:5386`); no role check in `studio.js`, `brand.js` |
| A client can make AI ads, capped at $3 a day | CONFIRMED (code) | `brandguard.js:128, 205, 393-401` |
| Inspiration hides Remove for a client | CONFIRMED (code) | `v2.js:2561`; the route is also off the client list |
| Library "Dress with a product" about 12 cents, open to a client | CONFIRMED (code) | `v2.js:3429`; `S_('dress')` on the client list |
| No purpose text for production, library, inspo | CONFIRMED (code) | `TAB_PURPOSE` has no such keys |
| Stale text: 5 columns, "goes to Canva", "briefs stay in Asana" | CONFIRMED (code) | `:3687`, `:3677`; `ah/production.js:2` header also says five columns |
| Dartee: 36 cards; #375 and #373 Live with 0 files; #368 "(static)" tagged Video; 9 cards with no owner | CONFIRMED (live) | `production_cards` today. Also #380 is Off with 0 files |
| Wrong format tags | CONFIRMED, cause found (code) | `formatOf` guesses from the title plus the first 600 characters of the brief. Any "hook", "edit" or "script" word makes it Video (`ah/production.js:48-54`). A set format on the card wins |
| Files pruned 60 days after going live, all but the last | CONFIRMED (code) | `ah/prodwork.js:21, 41, 1330` |
| No list view on the board | CONFIRMED (code) | nothing in `production.js` |
| No Slack DM when a card is assigned | CONFIRMED (code) | `saveCard` in `ah/production.js:214-250` sends nothing to Slack; DMs fire only on @mentions and client replies |
| `ROLE_TABS`, `#railSocial` are leftovers | CONFIRMED (code) | `:3784`, `:2341` |
| Hourly robot shows nowhere | CONFIRMED (code), with an addition | see Missed 1 |

### Wrong, now fixed in place

| Claim in the first draft | What is true |
|---|---|
| "Three pages have no purpose line" | No page shows one. `lx.css:37` hides the line on every page; it lives in the "..." menu. Three Make pages have no text even there |
| "The page title says Production" | The team title reads "Pipeline: brand". Only the client page says Production |
| "Studio From Asana reads Asana, goes empty when the mirror is off" | It reads the board's own table. Only the label says Asana |
| "Video needs a preview step" as a new build | A Cloudflare Stream step is already in the code for non-MP4 uploads. It needs two secrets. Whether they are set is UNVERIFIED |
| "The mirror switch is global, needs a per-brand option" | A per-brand pause route exists with no button. It stops reads only |
| "Client can save a key in Connections: UNVERIFIED" | Refused. The routes are not on the client allow list |
| "A client has no Asana" on the From Asana tab | The client does get a list there (the board's cards), under an Asana label |
| "Crumb may show Clients / Production" | It cannot while the new menu is on |
| "8 brands" in the Social table | 12 active brands. Three were not read |

### Still UNVERIFIED

- Lucky's follows and saved posts, and Social data for Dental Fresh, Veterinary Formula, The Golf Sock.
- Yak card counts and Yak #2's 22 open notes (not re-read).
- Studio use per brand, Inspiration saves per brand.
- The daily failing Social result pulls (`pull_error`), and the Bonk tray's 38 reference clips. Not re-read.
- Whether `CF_ACCOUNT_ID` and `CF_STREAM_TOKEN` are set on the worker.
- Whether "Fill the week" would pick another brand's clip.
- Live use of "Send to Canva".
- `brand.js:1586` (drafts shown to a client) and `index.html:3284` were not re-opened line by line; the role check finding (none in `brand.js`) supports them.

## Missed

Things in this area the first pass did not list. All from code unless marked.

1. The hourly robot has an off switch and a dry run, with no button. `POST /api/production/auto/switch` sets `settings.boardAuto`; `POST /api/production/auto` with `dry` returns what it would move (`ah/boardauto.js:711-718`). So the "What Locus did" log (N9) is mostly a screen over a route that exists.
2. More Pipeline routes with no screen: `/api/production/archive-stale` (bulk archive of old cards), `/api/production/format` (re-lay Asana briefs), `/api/production/frame-pull` and `/frame-probe` (pull files from a Frame folder on demand), `/api/make/undo`. Today these are only reachable by Claude or the assistant.
3. The whole Frame API has no screen. About 16 routes in `ah/frame.js` (tree, children, upload, share, move, rename, folder, audit, access, project). The only Frame call from a page is `/api/frame/start` in new client setup. So "Frame in Locus" today means the assistant, not a page.
4. File pruning and the Frame retry run inside the Asana tick (`brandAsanaTick`, `ah/asana-brand.js:1329-1337`). That function stops at its first line when there is no `ASANA_TOKEN`. If Asana is cut by removing the token, the 60-day prune and the Frame retries stop too. Move both out before the cut.
5. With the mirror off, "the tagger and results still run" (`ah/asana-brand.js:1333`). So mirror off does not end Asana use; step 6 in 4.3 is a real second switch.
6. Inspiration "Brief one like it" asks the assistant to "draft an Asana brief" (`v2.js:2540, 2568`). One more Asana dependency in words. Add to 4.3.
7. A client can change the brand file, not only read it. The client allow list has `POST /api/brand/save`, `save-many`, `del`, `merge`, `verdict`, `PUT /api/brand/doc`, `PUT /api/brand/rules`, and the voice routes for speaker, skill file and guide (`brandguard.js:407-413, 441-451`). So a client login can delete a persona, merge angles, set a test verdict and edit the copy skill. This is by the 2026-10-10 "client sees everything" rule, but it is a bigger gap than the read access in X2.
8. A client can turn Social on for its own brand: `PUT /api/social/brand {on}` is on the client list (`brandguard.js:456`), and so are follow (scraper credits), upload, post and post now. If Social is removed, take these routes off the list too, or a client can bring the tab back.
9. A client can remove a "Made by Locus" look from the Library (`brandguard.js:436`) but cannot press "Check Drive now" (the sync route is not on the list). The button still shows and will fail for a client.
10. The Ideas column does not read Inspiration saves (`p_inspo`) or the ideas bot's drafts (`idea_thread`). Both already exist per brand. This is the cheap way to replace the dead Social source (supports G2).
11. Off cards also show late (live: six on Dartee). Same one-line cause as bug 4.
12. Pipeline and Inspiration print no sentence at all under the title. Library prints a count line. With the purpose line hidden app-wide, these two are the emptiest page heads in the group.
13. The header says "Mirrored to Asana" on the client-facing words too: the Make panel's "Ad brief" door reads "in Asana too when the mirror is on" (`make.js:8`), and the Studio empty state says "reads a brief from Asana" (`studio.js:774`). A client can open both.
14. `p_work_file` has `stream_uid` and `play_url` columns (`ah/prodwork.js:72`): data we hold that tells which videos have a web copy. No screen shows "this file has no playable copy".
15. Brand count: the audit and its tables should cover 12 active brands (live). SpeedIn, Dental Fresh, Veterinary Formula and The Golf Sock were not in the first pass.
16. Card numbering has one odd row on Dartee: card number 5 ("31 B04") sits among the 300s and 400s (live). Harmless for "highest plus one", but it shows numbers were typed by hand in Asana and nothing checks them.

## Things I could not verify

- Studio and Inspiration use for brands other than Yak and VetriPaws (answers too large to read safely).
- Lucky's Social follows and saved posts (not read, size).
- Whether "Fill the week" would schedule another brand's reference clip.
- Whether the all-brands Brand table and Copy desk picker can still be reached in the live app.
- Whether a client can save a key in Studio > Connections (the window is offered; the server rule was not traced end to end).
- Whether `localBrief` numbering can ever clash with an Asana-made number.
- Live use of "Send to Canva".
