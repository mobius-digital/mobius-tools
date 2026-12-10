# Locus audit: every integration

Date: 2026-11-23. Read-only research. Nothing was edited, sent or changed.

How to read this:
- "From code" = read in the repo (worktree `fireflies-locus-funnel-analysis-031d50`).
- "From live data" = read today through the Locus MCP (GET only): `/api/integrations`, `/api/ask/connect`, `/api/connections`, `/api/ask/access`, `/api/social/accounts`, `locus_brands`.
- UNVERIFIED = I could not confirm it.
- Paths are relative to the repo root. `ah/` = `account-health/worker/src/`, `pw/` = `profit/worker/src/`.

Short answer: Locus holds far more access than its screens show. About 35 outside services are wired in. Only 16 agency items and 13 per-brand items appear on the Integrations page (corrected from 17 after the check: `ah/integrations.js:83` to `:109` builds 16). The biggest gaps are not missing APIs. They are (1) Shopify: zero stores have the app installed, (2) TikTok Ads: no developer app yet, (3) Attentive: no detail and no revenue showing for Ice & Gold, (4) two brands where the Meta token can only view (Dental Fresh, Veterinary Formula; Grunk is advertise only, which Locus can still write with), (5) Clarity missing on 8 of 11 brands, and (6) about ten working connections that have no card anywhere, so nobody can see if they break.

---

## 1) Inventory

### 1a. Screens in this area (one line each)

| Screen | Where | What it shows | Data source | Who | What you can do |
|---|---|---|---|---|---|
| Agency settings > Integrations | profile menu > Agency settings (`SET_SECS` `connections`, `profit/index.html:3703`; render `profit/index.html:12637`) | Top banner (N things to look at), "Mobius's own" cards in 4 groups, "Every brand" grid, "Ask clients for what is missing", Production Asana mirror switch | `GET /api/integrations` (`ah/integrations.js:42`), `GET /api/ask/connect` (`ah/connect.js:177`) | Team, agency view only | Open a card drawer, copy a client connect link or message, press Check now, paste a Klaviyo key or Clarity token per brand, paste the Discord secret |
| Brand settings > Integrations | Settings with a brand picked (`BRAND_SECS` `conn`, `profit/index.html:3725`) | 13 cards in groups Ads, Store, Website, Email and SMS, Work | same route, filtered to one brand | Team and the client login | Open drawer: what Locus gets, state, levels, steps, pick list, paste box, email tool switch (Klaviyo or Attentive), Shopify install link |
| Integration drawer | click any card (`profit/index.html:12737`) | "What Locus gets", note, Used by, Levels, Checks, steps with Open links and copy chips, pick list, paste box | the card's item | Team; client gets a cut-down one | Pick an account, paste a key, switch email tool |
| "Every brand" grid | Agency Integrations (`profit/index.html:12665`) | 11 columns: Meta, Google Ads, TikTok, Triple Whale, Shopify, GA4, Search, Email, Asana, Drive, Frame | `/api/integrations` brands | Team | Click a row to open that brand's Integrations |
| "Ask clients for what is missing" | Agency Integrations (`profit/index.html:12691`) | Per brand: missing items, skipped items, "Your turn" key boxes | `/api/ask/connect` | Team (Cole in practice) | Copy link, Copy message, Open, Check now, paste and save a key |
| Client connect page | public, no login: `onboard/connect.html?c=<token>` (`ah/connect.js:110`) | Only what Locus cannot read yet for that brand, with exact clicks; re-reads every 30 seconds | `connectGet` | The client | Tap "Done, I invited you", type store address or Google Ads ID, mark "We don't use this" |
| Shopify connections | Settings (older card, `profit/index.html:11999`, `12440`) | Per brand: store, installed or not, cohort months, install link, unmatched installs | `GET /api/connections` (profit worker) | Team | Map an unmatched store to a brand, Sync cohorts |
| Tools > Platform status | `NAV4.tools` `pulse` (`profit/index.html:5310`, `profit/desk.js:1330`) | Meta, Google Ads, Shopify, Pinterest, OpenAI, Claude status; history; 7 link-only platforms | public `GET /api/pulse/status` (`ah/pulse.js`) | Everyone | Read only. The "Send to all clients" button lives on the Slack card in #outages, not here |
| "Locus itself" card | Tools > Platform status (`profit/desk.js` smokeCard) | Daily smoke check: failing pages, token checks | `GET /api/smoke` (`ah/smoke.js`) | Team | Run now, switches |
| Data and jobs | Agency settings (`SET_SECS` `system`) | Are syncs running, stale brands | `/api/schedule-health` | Team | One-off repairs |
| Ask Locus settings | Agency settings (`strategist`) | Slack channels the app is not in ("Add the Mobius Digital app") | slackindex | Team | none here |
| Studio > Connections | Make > Studio button | OpenAI key, Atria connect, Canva connect, Higgsfield connect (the video AI, `profit/studio.js:633`, added after the check) | `p_studio_cfg`, `/api/atria/*`, `/api/studio/canva/*` | Team | Paste key, Connect, Disconnect |
| Ads > TikTok connect | `profit/v2.js:2072` | "Connect TikTok" or what direct adds | `/api/tiktok/start` | Team | Start OAuth (does nothing until the app exists) |
| Settings > Social > accounts | Brand settings > Social | Instagram, Facebook, TikTok, YouTube posting accounts and mode (live or draft) | `/api/social/accounts` (`ah/socialpost.js`) | Team; client GET allowed (`ah/brandguard.js:467`) | Connect TikTok, connect YouTube, pick the Meta Page |
| Ads > Trybe > Discord | `pw/discord.js` | Bot, server, channels, invite, look per brand | `/api/amb/discord` | Team | Store bot token, build server, post |
| Clients > Meetings | `profit/calls.js`, `profit/actions.js:601` | "Locus reads every Fireflies call within the hour" or "Connect" | `/api/meetings` (`ah/meetings.js`) | Team only (`AGENCY_TABS`) | Check now, Confirm, Skip |
| New client setup | Agency settings > Clients > New client (`profit/newclient.js`) | Step list: Asana, onboarding, Drive, Slack, Frame, Stripe, agreement, email, Calendly | `ah/newclient.js` | Cole | Run each step, Connect Frame |
| Access check | no screen; route only: `GET /api/ask/access` (`ah/metaaccess.js:26`, `ah/worker.js:8848`) | What the Meta token may do on each ad account; whether the Slack app is in each channel | Graph + Slack | nobody sees it | POST grants or runs the partner sweep |
| write_access | Ask Locus tool only (`ah/extwrite.js:152`) | What each stored token may change today, with the fix | live probes | Ask Locus | none |

### 1b. Every integration (what we hold, what we call, where it lands, where it shows)

A = agency-wide (one credential). B = per brand.

**1. Meta Marketing API** (A token, B account link). From code + live.
- Credential: `META_TOKEN`, the "Mobius Tools" system user (id 122105143005452664, live). Scopes named in code: `ads_read`, `ads_management`, `business_management`, `pages_read_engagement`, `pages_show_list`, `pages_manage_metadata`, `pages_manage_posts`, `instagram_content_publish`. Page tokens cached in `settings.pageTokens`.
- Host: `graph.facebook.com/v23.0`.
- Reads: account discovery (`ah/worker.js:614`), insights daily and hourly, ad level daily (`ah/worker.js:983`), activity log, creatives, video source, placement and age breakdowns, live structure (`metaLive`), `user_tasks`, partner assets (`client_ad_accounts`, `client_pages`, `client_pixels`, `client_product_catalogs`, `ah/metaaccess.js:77`).
- Writes (`ah/metawrite.js`): pause, resume, budget, min spend and cap, rename, duplicate ad set, create ad (image upload, creative, ad), copy an ad, change ad copy, undo. Also built (corrected after the check): create a campaign (`meta_create_campaign`, `:775`), create an ad set (`meta_create_adset`, `:797`), set start and end time (`meta_schedule`, `:739`), bid strategy (`meta_bid`, `:654`), targeting with include and exclude of existing custom audiences (`meta_targeting`, `:690`). Of these, `create_adset`, `schedule`, `ad_copy` and `copy_ad` are also kinds on `POST /api/meta/write` (`:1254`), so the Locus MCP can send them. Create campaign, bid and targeting are Ask Locus cards only. No Locus screen has a button for create ad set, schedule, bid, targeting or create campaign (grep of `profit/*.js` finds none). `assigned_users` for the hourly partner sweep (`ah/metaaccess.js:94`). Instagram and Facebook organic posting (`ah/socialpost.js:127`).
- Tables: `accounts`, `connections` (kind meta), `daily_insights`, `hourly_insights`, `ad_daily`, `ads`, `meta_campaigns`, `meta_adsets`, `activities`, `ad_creative`, `ad_tag`, `ad_breakdown`, `p_meta_write`, `p_launch`, `p_trybe_ad`, `social_account`.
- UI: Ads > Meta, Calls, Launch, Updates, Tests, Trybe, Today, Day check, Reports, Your ads page, Social.
- Live: 11 brands linked. Manage on Bonk, Dartee, Ice & Gold, Lucky, Party Patch (2 accounts), VetriPaws, Yak. **Grunk = advertise only (no MANAGE). Dental Fresh and Veterinary Formula = view only (ANALYZE). The Golf Sock = error, owner has not granted access. SpeedIn = no ad account.** Note (from code): `metaCan` accepts MANAGE or ADVERTISE, so writes work on Grunk. Only the two view-only brands are refused.

**2. Triple Whale** (A key, B shop). From code + live.
- `TW_API_KEY`. Host `api.triplewhale.com/api/v2`: `summary-page/get-data` (`ah/worker.js:1825`), `attribution/get-orders-with-journeys-v2` (`ah/worker.js:1666`), `orcabase/api/sql` (warehouse SQL, `ah/stratdata.js:17`, also Amazon orders `ah/worker.js:3401`).
- Tables: `tw_daily`, `tw_ad_attr`, `tw_orders`. No writes.
- UI: every money page, attribution on every ad surface, Customers, reports, briefs.
- Live: shop set and fresh on Bonk (14,722 orders), Dartee (6,782), Lucky (6,190), Ice & Gold (1,741), Grunk, Party Patch, Veterinary Formula, Yak. **No shop: Dental Fresh, SpeedIn, VetriPaws.**

**3. Google (one service account, five jobs)** (A). From code + live.
- `GOOGLE_SA_KEY` with domain-wide delegation, acting as cole@ or ahsan@. `GOOGLE_CLIENT_ID` for sign-in. `GOOGLE_CLIENT_SECRET` for the YouTube OAuth. MCC `556-646-8199`.
- Scopes in code: `drive`, `drive.readonly`, `gmail.send`, `analytics.readonly`, `webmasters.readonly`, `adwords`, `calendar.events`, `youtube.upload`, `youtube.readonly`, `cloud-platform`.
- a) **Sign-in**: `oauth2.googleapis.com/tokeninfo`.
- b) **Drive and Docs**: `drive/v3/files` read, create folder, copy, share, upload; Doc read; signed agreement PDFs. UI: Library, New client, briefs, Ask Locus. B link = Drive folder (`connections` kind drive).
- c) **Gmail**: send only (`ah/mail.js`, `gmail/v1/users/me/messages/send`). Welcome email, agreements, reminders. No inbox read.
- d) **GA4**: `analyticsdata.googleapis.com` runReport, `analyticsadmin` accountSummaries (`ah/google.js:139`). UI: Money > Site, leak finder. Live: 20 properties visible; linked on all 11 current brands.
- e) **Search Console**: `webmasters/v3/sites` (`ah/google.js:192`). UI: Money > Search. Live: 8 sites visible. Linked: Dartee, Lucky, Party Patch, Veterinary Formula, Ice & Gold, Yak. **Missing: Bonk, Grunk, Dental Fresh, SpeedIn, VetriPaws.**
- f) **Google Ads API v25** (`googleads.googleapis.com`): GAQL reads for campaigns, ads, asset groups, search terms, change events (`ah/google.js:217`). Writes (`ah/googlewrite.js`): status, budget, target ROAS or CPA, rename, keywords, keyword bid, negatives, RSA text; manager link invite. Tables: `connections` kind google_ads, `p_ext_write`, settings caches. UI: Ads > Google, Changes, leak finder. Live: 13 accounts under the manager; linked direct on Bonk, Dartee, Grunk, Lucky, Party Patch (and Golf Sock). **Not linked: Ice & Gold, Yak, Veterinary Formula, Dental Fresh, VetriPaws, SpeedIn.**
- g) **Google Calendar**: `calendar/v3` (`ah/blocks.js:71`). Time blocks. Not on the Integrations page.
- h) **YouTube**: Data API with `YT_API_KEY` (watch other brands, `ah/social.js:115`); upload through OAuth (`ah/socialpost.js:184`). Live: Lucky YouTube connected, draft mode.

**4. TikTok, two different apps.** From code + live.
- Ads (Marketing API, `business-api.tiktok.com`, `TIKTOK_APP_ID` / `TIKTOK_APP_SECRET`, `ah/tiktok.js`, writes `ah/tiktokwrite.js`): **off. Live note says "No TikTok developer app yet".** Nothing has ever run against the real API. TikTok numbers come only from Triple Whale (Dartee, Grunk, Lucky, Ice & Gold show "part").
- Organic posting (Content Posting API, `TIKTOK_CLIENT_KEY` / `TIKTOK_CLIENT_SECRET`, `ah/socialpost.js:138`): keys are set (live). Lucky connected 2026-10-20, draft mode.

**5. Shopify.** From code + live.
- The "Mobius Digital" public app (`pw/worker.js` install and callback, `pw/shopifyapp.js` embedded page). Scopes asked: `read_orders, read_customers, read_products, read_reports, write_products, write_discounts` (`profit/shopify.app.toml:52`).
- Reads: ShopifyQL cohorts, products, orders report. Writes built: product status, title, tags, price; discount codes (`ah/shopifywrite.js`). Table `p_shopify`, `p_cohorts`.
- Also: public `products.json` on the storefront (no token) for product titles and photos.
- **Live: status `not_connected` for all 12 brands. Zero installs. One unmatched test store (`quickstart-f7ea6f9b`). Dental Fresh, SpeedIn, VetriPaws have no store address at all.** Everything Shopify in Locus is empty or falls back to Triple Whale. Memory says the app was submitted to Shopify 11-15 and waits on the reviewer.
- Separate: the Supply engine has its own app for Lucky's store (stock, buying). Reached through the `SUPPLY` binding.

**6. Klaviyo** (B key). From code + live.
- Private key per brand in `p_br_doc` key `klaviyo`. Host `a.klaviyo.com`, revision 2025-07-15.
- Reads (`ah/klaviyo.js`): accounts, lists, segments, flows, flow-messages, campaigns, campaign-messages, templates, template-render, metrics, metric-aggregates, campaign-values-reports, flow-values-reports.
- Writes (`ah/klaviyowrite.js`): flow status, campaign draft, schedule, unschedule, cancel, clone. Never sends at once.
- UI: Money > Email, Calendar (scheduled sends), Ask Locus cards.
- Live: connected on Bonk, Dartee, Grunk, Lucky, Party Patch, VetriPaws, Yak. **Missing: Dental Fresh, Veterinary Formula, SpeedIn (SpeedIn and VF say they invited us; the key is Cole's turn).** Ice & Gold uses Attentive.

**7. Attentive** (B, through Triple Whale only). From code + live.
- No API call. Reads `tw_ad_attr` rows on Attentive links (`ah/integrations.js:147`). "Detail: not built".
- **Live: Ice & Gold shows off. "No orders credited to Attentive in Triple Whale in the last 30 days."** So Ice & Gold's whole email and SMS channel is invisible in Locus.

**8. Slack** (A). From code + live.
- `SLACK_BOT_TOKEN`, `SLACK_USER_TOKEN` (posts as Cole), `SLACK_SIGNING_SECRET`. Router worker `slack-router`.
- Methods used: chat.postMessage, update, delete, postEphemeral, scheduleMessage, getPermalink; conversations.list, info, history, replies, members, create, invite, inviteShared, join, open, setPurpose; users.info, list, lookupByEmail; files upload and delete; reactions; pins; views.open and update; search.messages; canvases.create.
- Tables: `slack_msg`, `slack_chan` (a full index of every brand channel, kept for ever), `briefs.slack_ts`, settings.
- UI: Ask Locus, every post, Slack and sending settings.
- Live: the app is a member of all 21 brand channels. Lucky has no client channel. The Golf Sock has none.

**9. Asana** (A token, B project). From code + live.
- `ASANA_TOKEN` (Cole's personal token, so posts show as Cole). Host `app.asana.com/api/1.0`.
- Calls: tasks read, create, update, stories, subtasks; sections; projects; custom fields; webhooks; project templates (instantiate, save as template); workspace addUser; jobs.
- Tables: `p_br_batch`, `p_br_angle`, `p_br_doc` key asana, `p_action`.
- UI: Tests, Pipeline, Tasks, Team workload, Calendar steps, New client.
- Live: every brand I read has a project linked and synced at 22:00 today.

**10. Frame.io V4** (A OAuth, B project link). From code + live.
- Adobe IMS OAuth (`ah/frame.js`), `api.frame.io`. Reads tree, children, audit; writes folder, project, move, rename, share link, project user. No delete (by design). `ah/framesync.js` goes the other way: it keeps the Frame folder in step with the versions on the Pipeline card (moves old versions aside, uploads the current one). Pulling Frame files onto a card is `POST /api/production/frame-pull` (`ah/boardauto.js`). Frame comments are not read at all; review notes live in Locus (`ah/prodwork.js`).
- Live: connected 2026-11-06. Project link recorded on every brand except SpeedIn (Asana, Drive and Frame all "off" there, from the smoke check's stored state).
- Note: the agency card says "Used by: New client (the review project)". That is out of date. Pipeline, Trybe and Ask Locus use it too.

**11. Stripe** (A). `STRIPE_SECRET_KEY`. Calls: customers, products, invoiceitems, subscriptions, webhook_endpoints; public `/stripe/webhook`. Used by New client (first invoice, then autopay) and, corrected after the check, by Brand settings > About > Retainer billing (`profit/index.html:12069`, `ah/newclient.js:692` `readBilling`): what the client pays, the billing day, the next invoice, and a button to move the billing day. The Ledger worker also reads Stripe charges into agency revenue with its own key (`ledger/worker/src/worker.js:1890` `syncStripe`). The card's "New client only" text is out of date. Live: ok.

**12. Calendly** (A). `CALENDLY_TOKEN`, one webhook (`ah/calendly.js`). Only the strategy-session event type counts. **Not on the Integrations page.** Live state UNVERIFIED.

**13. Fireflies** (A). `FIREFLIES_API_KEY`, `api.fireflies.ai/graphql`, public `/fireflies/webhook` (`ah/meetings.js:50`, `ah/worker.js:8194`). Transcript in, action items out. UI: Clients > Meetings. **Not on the Integrations page.** Live state UNVERIFIED (the Meetings screen has its own "connected" flag).

**14. Microsoft Clarity** (B token). `clarity.ms/export-data` (`ah/clarity.js`). 3 days of data, 10 calls a day. UI: Money > Site > Behaviour. Live: **connected only on Lucky, Grunk, VetriPaws.** Missing on 8. Ice & Gold, Veterinary Formula and Yak say they invited us; the token is Cole's turn.

**15. Post-purchase survey: Fairing or KnoCommerce** (B key). `app.fairing.co/api/responses`, `api.knocommerce.com` (`ah/survey.js`). Table `survey_responses`. UI: Money > Customers card. **Live: off on every brand I read. Never run against a real key.**

**16. Atria** (A OAuth, MCP at `api.tryatria.com/mcp`, scope `atria:read`). `ah/atria.js`. Reads library ads, transcripts, tags, boards; copies clips to R2. UI: Inspiration, Season swipe files, creator links, ideas. Live: connected 2026-09-29.

**17. Canva** (A OAuth, Connect API). `pw/studio.js`. Folder per batch, one design per ad. Live: ok.

**18. OpenAI** (A key in `p_studio_cfg`). Image model for Studio and Ask Locus images. Live: ok.

**19. Anthropic** (A, `ANTHROPIC_API_KEY`). Ask Locus, briefs, reports, research, tagging, code sandbox for PDFs. Live: ok.

**20. Gemini** (A, `GEMINI_API_KEY`). Watches reference videos. Live: ok.

**21. ScrapeCreators** (A, `DOWNLOADER_KEY`, `api.scrapecreators.com`). Instagram, TikTok, YouTube profiles, posts, transcripts. UI: Social (watch), ideas. Live: ok.

**22. Discord** (A). Two parts: sign-in secret for creator join links (on the Integrations page, live ok) and the bot token that builds and posts in each brand's server (`pw/discord.js`, **not on the page**).

**23. Trybe** (B key in `p_br_doc` key trybe). `api.jointrybe.com/v1` (`ah/trybe.js:27`). Submissions and creator results. UI: Ads > Trybe. **Not on the Integrations page.** Per-brand state UNVERIFIED.

**24. Lucky creator app** (Lucky only). Supabase REST with the service key, plus `LUCKY_PROGRAM_KEY` for program stats (`ah/lucky.js`, `ah/trybe.js:336`). Live: ok.

**25. Air** (B share link, no key). `api.air.inc/shorturl` (`ah/assets.js:65`). Library source for Grunk. Not on the page.

**26. Cloudflare Stream, Images, R2, Queues** (A). `CF_STREAM_TOKEN` for video transcode (`ah/prodwork.js:1182`), `IMAGES` binding, R2 `mobius-amb-media`, queue `mobius-ideas`. Not on the page.

**27. Status feeds** (public, no key). metastatus.com, ads.google.com status, shopifystatus.com, status.pinterest.com, status.openai.com, status.anthropic.com (`ah/pulse.js:15`). 5-minute cron. Posts to #outages.

**28. Internal bindings**: `SUPPLY` (stock, buying, drops), `LEDGER` (agency revenue, Ask Ledger), `PROFIT`, `CAL` (the old Lineup calendar database). From `account-health/worker/wrangler.toml`.

**29. Amazon**: no direct connection. Bonk's Amazon orders come from Triple Whale's `orders_table` by SQL (`ah/worker.js:3398`).

**Searched for and not found in any worker (from code):** Postscript, Recharge, Okendo, Judge.me, Yotpo, Loox, Gorgias, Google Merchant Center API (only help links), Pinterest Ads, Snapchat, Microsoft Ads, Amazon Ads or SP-API, Intelligems, QuickBooks, Zoom. Attentive has no API call.

### 1c. Who has what (live, 2026-11-23)

Y = connected. TW = only through Triple Whale. - = not set up. ? = not read.

| Brand | Meta (token can) | Google Ads direct | TikTok | Triple Whale | Shopify app | GA4 | Search Console | Clarity | Survey | Email | Asana | Drive | Frame |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Bonk Golf | Y (manage) | Y | - | Y | - | Y | - | - | - | Klaviyo Y | Y | Y | Y |
| Dartee Golf | Y (manage) | Y | TW | Y | - | Y | Y | - | - | Klaviyo Y | Y | Y | Y |
| Grunk Dolfer | Y (advertise only) | Y | TW | Y | - | Y | - | Y | - | Klaviyo Y | Y | Y | Y |
| Ice & Gold | Y (manage) | - | TW | Y | - | Y | Y | - (invited) | - | Attentive, nothing showing | Y | Y | Y |
| Lucky Golf | Y (manage) | Y | TW | Y | - | Y | Y | Y | - | Klaviyo Y | Y | Y | Y |
| Party Patch | Y (manage, 2 accounts) | Y | - | Y | - | Y | Y | - | - | Klaviyo Y | Y | Y | Y |
| Yak Sports | Y (manage) | - | - | Y | - | Y | Y | - (invited) | - | Klaviyo Y | Y | Y | Y |
| VetriPaws | Y (manage) | - | - | - | - (no store address) | Y | - | Y | - | Klaviyo Y | Y | Y | Y |
| Veterinary Formula | Y (view only) | - | TW | Y | - | Y | Y | - (invited) | - | TW only, no key (invited) | Y | Y | Y |
| Dental Fresh | Y (view only) | - | - | - | - (no store address) | Y | - | - | - | - | Y | Y | Y |
| SpeedIn | - | - | - | - | - (no store address) | Y | - | - | - | - (invited) | - | - | - |
| The Golf Sock (paused) | error: no permission | Y | ? | ? | - (store address set) | ? | ? | ? | ? | ? | ? | ? | ? |

Sources: `/api/integrations` in full for Bonk, Dartee, Dental Fresh, Lucky, Ice & Gold; `/api/ask/connect` for all; `/api/connections` for Shopify; `/api/ask/access` for the Meta column. The "?" cells were filled in the check from `/api/smoke` `conn_state` (this morning's stored state of every card, 11 brands). The Golf Sock is left out of the Integrations report, the connect list and the smoke check on purpose (paused test account), so its row stays "?".

Social posting accounts (live, Lucky only read): Instagram live, Facebook live, TikTok draft, YouTube draft. Other brands UNVERIFIED.

---

## 2) Per view

**Agency view (team, All clients).** From code.
- Agency settings > Integrations shows Mobius's own 16 cards, the every-brand grid, the ask-clients card and the Production Asana mirror switch.
- Tools > Platform status, Data and jobs, Ask Locus settings.
- Wrong place: the Production "Asana mirror" switch sits at the bottom of Integrations (`profit/index.html:12727`). It is a Pipeline setting.
- Wrong place: "Your turn" key boxes (Cole pastes Klaviyo keys and Clarity tokens) are buried inside "Ask clients for what is missing". The same paste box also exists in each brand's drawer. Two doors for one job.

**One brand picked (team).** From code.
- Brand settings > Integrations: 13 cards. Brand settings > Social holds the posting accounts. Ads > TikTok holds its own Connect button. Ads > Trybe holds the Trybe key and the Discord server. Make > Studio holds OpenAI, Atria, Canva.
- So one brand's connections live in five places. Nobody can answer "what is Dartee connected to" from one screen.
- Agency-wide items (Atria, Canva, OpenAI) are reached from a brand screen (Studio > Connections). Agency settings in a brand page.

**Client login.** From code (`ah/brandguard.js:164`, `540`, `541`, `179`).
- Sees Brand settings > Integrations for its own brand only. `agency: []`. Pick lists are emptied and level notes removed, so no other client's account name leaks. Good.
- May paste only: Drive link, Frame link, Klaviyo key, Clarity token, survey key. Never a Meta, Triple Whale, GA4, Search Console or Google Ads id.
- Problem: the cards still show steps written for the team. Examples a client would read: "Cole presses Connect TikTok", "Locus discovers the account within the hour ... or asks you in #mobius-newbiz", "Set up before New client existed", "Blocked today: Shopify paused the app review". The friendlier client wording already exists in `ah/connect.js:29` (the connect link). It is not used here.
- Problem: a client sees cards it cannot act on (Meta, Google Ads, GA4, Search Console, TikTok, Triple Whale show as "Not set up" with no button).
- Problem: Asana, Drive and Frame cards show raw links. Drive's root folder is Cole-only, so a client link may not open. UNVERIFIED which link is shown per brand.
- Tools > Platform status is visible to clients (not in `AGENCY_TABS`). It also shows OpenAI and Claude status. Harmless but odd.
- Stale text: the Client access section hint says clients "see everything about this brand, read-only" (`profit/index.html:3731`). Since 2026-10-10 a client can change things (the brand edition).

---

## 3) Problems

### Broken or misleading today (from live data)

1. **Shopify: zero installs.** Every brand reads "Not installed". Cohorts, product receipts, the Strategist's Shopify cards, and "Stock is on for every brand with the Shopify app" all depend on it. Only Lucky has old cohort rows (12 months, as of 2026-08-23).
2. **Shopify card text is out of date.** It says "Shopify paused the app review on 2026-08-31" and lists read scopes only (`ah/integrations.js:203`). The toml now asks for write scopes too, and memory says the app was resubmitted 11-15. `ah/shopifywrite.js` header also still says the app is read-only.
3. **Meta permission is missing from the Integrations page.** (Corrected after the check.) The Integrations card says "ok" for Grunk, Dental Fresh and Veterinary Formula because the sync reads fine. The token can advertise on Grunk (enough for Locus writes: `metaCan` takes MANAGE or ADVERTISE) and only view on the two Synergy brands, where every change is refused. It is not fully invisible: Ads > Meta > Campaigns greys the controls and shows the fix ("Locus can only read this ad account", `profit/v2.js:1315`, fed by `/api/meta/live`), and every write card is refused with the fix before anything is sent. What has no screen is the one list of every account and what the token may do (`/api/ask/access`), and the Integrations card and the every-brand grid do not carry it.
4. **Ice & Gold email is blank.** Tool = Attentive, and Triple Whale credits it nothing in 30 days. Either link tracking is off in Attentive or Attentive is not connected in their Triple Whale. The connect link also skips email for Attentive brands (`ah/connect.js:98`), so the client is never asked.
5. **TikTok confusion.** The agency card says "No TikTok developer app yet" while Social shows TikTok connected with keys. They are two apps (ads vs posting). The page does not say so. Memory says the ads app was submitted for review on 2026-10-08. Six weeks on, state unknown.
6. **Clarity is "Your turn" on three brands** that already invited us (Ice & Gold, Veterinary Formula, Yak). Same for Klaviyo on SpeedIn and Veterinary Formula. These wait on Cole making a key.
7. **The Golf Sock** Meta account errors on every access read. It is paused, but it is still `active: true` in `locus_brands` and still polled.
8. **Three brands have no Triple Whale shop** (Dental Fresh, SpeedIn, VetriPaws). Per the tw-attribution rule, no attributed number exists for them. VetriPaws runs ads now.

### Not on the Integrations page at all (from code)

Fireflies, Calendly, Google Calendar, YouTube (key and upload), TikTok posting, Instagram and Facebook posting, Trybe key per brand, Discord bot token, Air, Cloudflare Stream, Supply, Ledger, the Amazon read through Triple Whale. Higgsfield (the video AI key in Studio) belongs on this list too. If any of these breaks, the page still says "Nothing is broken across the agency". The daily smoke check (`ah/smoke.js`) makes three live token calls (Meta, Asana, Slack), reads every page route, and also runs the Integrations report and flags any card that was "ok" yesterday and is not today (corrected after the check). So the 16 agency cards and 13 brand cards are watched daily. Anything with no card is not.

### Labels and purpose

- "Integrations" (page), "Connections" (old name, still in code comments, the Studio button and `/api/connections`), "Connect link", "Platform status", "Data and jobs", "Data health": six names for "is it plugged in and working". A person cannot tell which to open.
- The grid column "Search" means Search Console. "Email" shows a tick or the word "Attentive". Clarity and Survey have no column, so the grid hides the two most-missing items.
- State words: "Partly", "Check", "Not set up", "Broken". "Partly" means "only through Triple Whale". Say that.
- Agency cards show "Used by ..." under the name. Brand cards show "What Locus gets". Two patterns on one page.
- "Mobius's own" as a heading is unclear. "Connected once for every brand" is what it means.
- The page has a purpose line (the section hint) but no "what to do next". The useful line would be: "3 things need you: Clarity token for Yak, Klaviyo key for SpeedIn, ..."
- Meta fix text lists `ads_read, business_management, pages_read_engagement` (`ah/integrations.js:83`). Writes need `ads_management`. Out of date.
- Stripe "Used by: New client only". True, and a sign of an unused connection (see section 4).

### Duplicates

- Paste a Klaviyo key: brand drawer, the ask-clients card, My work / todo (`profit/todo.js:67`). Three places.
- Shopify status: the Integrations card and the older Connections card (`/api/connections`). Two data sources for one fact.
- Platform status vs Data and jobs vs "Locus itself" vs Integrations banner: four health views.
- Agency Integrations grid vs `/api/ask/connect` list: both are "which brand is missing what", drawn twice on the same page with different item sets (grid has 11 columns and no Clarity; connect list has 7 items and no Shopify, TikTok, Asana, Drive, Frame).

### Page length

Agency Integrations is one long scroll: banner, 16 cards in 4 groups, an 11-column grid, 11 client rows with key boxes, the Asana mirror card. Split into sub tabs:
- **Needs you** (default): only the open items, each with its one button.
- **By brand**: the grid, with every item as a column, click a cell to fix it.
- **Mobius accounts**: the agency cards.
- **Ask a client**: links and messages.
- **Status**: Platform status and the smoke check, moved in from Tools.

### Half-built or never run for real (from code comments)

- TikTok ads read and write: never run against the real API.
- Shopify writes: built, zero stores.
- Fairing and KnoCommerce: built, no key on any brand, never run live.
- Attentive detail: "not built".
- Slack Connect invite: `not_allowed_token_type` on 2026-10-02; clients are invited by hand.
- Meta Pages: some refuse assignment (`pages_manage_metadata`), done by hand.
- Meta pixels: the app may not assign them; by hand.
- YouTube and TikTok posting sit in draft mode until platform review passes.

### Empty states

- Money > Site > Behaviour is empty on 8 brands (no Clarity).
- Money > Search is empty on 5 brands.
- Money > Customers survey card is empty everywhere.
- Money > Email shows nothing for Ice & Gold, Dental Fresh, Veterinary Formula, SpeedIn.
- Ads > TikTok shows Triple Whale totals only.
- Ads > Google shows Triple Whale totals only for 6 brands (and nothing where Triple Whale has no Google spend).

---

## 4) Data we have but do not show, and work still done outside Locus

### Access we hold and do not use (from code; items marked UNVERIFIED were not traced end to end)

**Meta** (token has ads_management and business_management):
- Create a campaign or an ad set. (Corrected after the check: this IS built.) `meta_create_campaign` and `meta_create_adset` exist in `ah/metawrite.js`; create ad set is also a `meta_write` kind. The gap is that no screen offers them. Create campaign can only be reached by asking Ask Locus. Memory (11-13) still says "Locus cannot create campaigns", so the team does not know. NOT tested live per the code notes.
- Set start and end times. (Corrected: built.) `meta_schedule` sets start and end on an ad set, and kind `schedule` is on `POST /api/meta/write` since 2026-10-27. The memory line "meta_write has no end_time kind" is out of date or the kind was never tried. No screen button.
- Audiences. Attaching or excluding an EXISTING custom audience on an ad set is built (`meta_targeting`, Ask Locus only). Creating a new custom audience (for example giveaway entrants, pixel Lead 30d) is not built. No screen for either.
- Account spending limit. Memory says limits are hard-coded (`KNOWN_LIMITS`) and Grunk hit its limit.
- Pixel and dataset quality, event match quality, catalog diagnostics. Not read. The onboarding asks for pixel and catalog access and then does nothing with them.
- Ad comments, Page and Instagram insights, Instagram comments and DMs. Not read. (Organic posts are published but their own insights come through the scraper. UNVERIFIED.)
- Ad delivery issues and rejections are read only for Trybe ads (`p_trybe_ad`), not for every ad.
- Partnership ads: the Meta MCP cannot publish them; pasted by hand.
- The `/api/ask/access` report (who can manage what) has no screen.

**Google**:
- Merchant Center: no API call at all. Feed disapprovals are the top Shopping leak for apparel, jewelry and golf.
- Google Ads: create campaigns, asset groups, conversions audit, auction insights, recommendations. Not used.
- GA4: realtime, audiences, key events setup. Not used.
- Search Console: URL inspection, sitemaps, index coverage. Not used.
- Gmail: send only. No reading of client email threads into Requests.
- Calendar: only time blocks. Client calls are not pulled onto the Locus calendar. UNVERIFIED.
- 20 GA4 properties and 13 Google Ads accounts are visible; several belong to past clients (Le Pickle, My Instant IV, Lasting Portrait, US Bullion Reserve, HTH Signs). Access nobody cleaned up.

**Triple Whale**: the SQL warehouse is open (`orcabase/api/sql`). Used only by Ask Locus and the Amazon read. Product-level sales, refunds, subscription rows, pixel events and creative tables could feed screens without Shopify. This is the fastest way around the Shopify block.

**Klaviyo** (full-access keys): profiles and events, forms and signup rates, coupons, catalog, list growth by source, flow creation, template editing. Reads are deep; building an email still happens in Klaviyo.

**Slack**: a complete, permanent index of every client channel (`slack_msg`). It is used for search and the digest. It is not shown as a per-brand "what the client asked" inbox. Scheduled messages, reminders, user groups and canvases are barely used.

**Stripe**: (corrected after the check) partly used. Brand settings > About > Retainer billing already shows the amount, billing day and next invoice per brand and can move the day. The Ledger pulls Stripe charges into revenue. What is still missing is one agency list: paid or late, failed cards and MRR across all clients, on the client row or in Agency economics.

**Asana**: attachments (memory: "no files ever land on cards"), portfolios, due-date rollups beyond workload.

**Frame**: comments and approvals on a file are not read back onto the Pipeline card. CONFIRMED in the check: no comments call in `ah/frame.js` or `ah/framesync.js`. Also unused and with no screen: `GET /api/frame/access` (who can see which project), `GET /api/frame/audit` (the account audit log), `POST /api/frame/project-user` (put a person on a project).

**Fireflies**: only finished transcripts. Search across all calls, talk time and soundbites are not used.

**Calendly**: only strategy-session bookings for new clients. All other bookings are ignored.

**Atria**: read scope only. Competitor tracking, radar and creative tagging exist in Atria and are not pulled.

**Canva**: push only. Finished designs do not come back.

**Clarity**: the API only gives 3 days and 10 calls. We already keep a daily history. Recordings stay in Clarity.

### Still done outside Locus

| Job | Where it happens today | Why |
|---|---|---|
| Build a campaign or ad set, set dates, audiences, exclusions | Ads Manager or the Meta MCP | (corrected) the writes exist in `metawrite.js` but have no button on any screen; only Ask Locus or the MCP reaches them. New custom audiences are not built |
| Raise an ad account spending limit, billing | Ads Manager | not read or written |
| Partnership (creator) ads | Ads Manager paste | API cannot publish |
| Assign team to some Pages and all pixels | Meta Business settings | Meta refuses the app |
| Build and design emails, flows, forms, segments | Klaviyo | writes cover status, draft, schedule only |
| Anything Attentive | Attentive | no connection |
| Store work: themes, pages, discounts, products, collaborator requests | Shopify admin, Claude in Chrome | app not installed; Shopify has no collaborator API |
| Product feed fixes | Merchant Center | no connection |
| Reviews, UGC photos | Okendo, Judge.me, Loox or similar | no connection |
| Customer service | Gorgias or the store inbox | no connection |
| Subscriptions (pet brands) | Recharge or Shopify Subscriptions | no connection |
| Writing briefs | Asana | by design: Asana is where the team types |
| Review and comment on video | Frame | by design; comments not mirrored |
| Client chat | Slack | by design; Requests exists but Slack wins |
| Client keys (Klaviyo, Clarity) | Cole logs in to each tool and pastes | keys must be made by a person |
| Invite a client to a Slack channel | Slack | token type refused |
| TikTok ads | TikTok Ads Manager | app not approved or not set |
| Amazon (Bonk) | Seller Central | only orders via Triple Whale |
| Retainer invoices after the first | Stripe dashboard, Cashew | (corrected) per brand it is in Brand settings > About > Retainer billing; there is no all-clients view |
| Sheets | Budget plans clients saw | UNVERIFIED which are still live |

---

## 5) Recommendations

Size: S = under a day, M = a few days, L = a week or more.

### Fix what is broken first

1. **Get one Shopify install through (Lucky first, it is Cole's store).** Reason: every Shopify feature is dead code until one store is on. If review is still blocked, use Triple Whale SQL as the stand-in for product-level sales. Size: S to chase, M for the SQL stand-in.
2. **Show Meta permission on the Meta card and in the grid** (manage / advertise only / view only), using `accessReport`. Dental Fresh and Veterinary Formula should read amber with the fix; Grunk should say "advertise only, changes work". Reason (corrected): the warning only shows once someone opens Ads > Meta > Campaigns or tries a change. Size: S.
3. **Close the "Your turn" keys**: Clarity for Ice & Gold, Veterinary Formula, Yak; Klaviyo for SpeedIn and Veterinary Formula. Reason: the clients already did their part. Size: S (Cole's time, no code).
4. **Fix Ice & Gold email**: ask Fela to turn on Attentive link tracking and connect Attentive in Triple Whale; add an Attentive item to the connect link instead of skipping it. Reason: a whole channel is blank for a paying client. Size: S.
5. **Rewrite stale card text**: Shopify review note and scopes, Meta token scopes, Frame "used by", TikTok (say "ads app" vs "posting app"). Size: S.
6. **Set a Triple Whale shop for VetriPaws** (and Dental Fresh when it becomes ours). Reason: no attributed numbers without it. Size: S.

### Rename, move, merge

7. **Rename** the page to "Connections" everywhere, or "Integrations" everywhere. Pick one word. Reason: six names for one idea. Size: S.
8. **Merge** the every-brand grid and the ask-clients list into one "By brand" table. Add Clarity, Survey, Trybe, Social posting and Meta permission columns. A cell opens the fix. Reason: two lists that disagree. Size: M.
9. **Move** Tools > Platform status and the "Locus itself" card into the same place as Connections, as a "Status" sub tab. Reason: "is something down" and "is something unplugged" are one question. Size: S.
10. **Move** the Asana mirror switch to Make > Pipeline settings. Size: S.
11. **Move** Studio > Connections (OpenAI, Atria, Canva) to Agency settings. Keep a link from Studio. Reason: agency items should not hide inside a brand tool. Size: S.
12. **Add the missing cards**: Fireflies, Calendly, Google Calendar, YouTube, TikTok posting, Instagram and Facebook posting, Trybe (per brand), Discord bot, Cloudflare Stream, Supply, Ledger, Air. Each with state and a fix. Reason: "Nothing is broken" must mean it. Size: M.
13. **Split** agency Integrations into sub tabs: Needs you, By brand, Mobius accounts, Ask a client, Status. Size: M.
14. **Client view**: use the connect-link wording (`ah/connect.js` ITEMS) in the client's Integrations page, hide cards the client cannot act on behind "Connected by Mobius", and hide team-only steps. Reason: clients read text meant for Cole. Size: M.
15. **Remove** The Golf Sock from active polling, or mark it paused in the brands table. Reason: it errors on every sweep. Size: S.
16. **Fix** the Client access hint that says "read-only". Size: S.
17. **Give the connections with no card a card, and the smoke check picks them up for free** (Fireflies, Calendly, Higgsfield, Trybe keys, Discord bot, YouTube and TikTok posting, Stream). Reason (corrected): the smoke check already flags any Integrations card that stops being "ok". Most cards only check that a key is present, not that it still works; add a live call for Stripe, OpenAI, Gemini and ScrapeCreators. Size: M.

### Build new on access we already hold

18. **Meta: put the build writes on a screen.** (Corrected: most of the back end exists.) Add "New campaign", "New ad set", "Set dates", "Audiences" buttons on Ads > Meta > Campaigns that call the existing `meta_create_campaign`, `meta_create_adset`, `meta_schedule`, `meta_targeting`. Add `create_campaign`, `targeting` and `bid` to the `meta_write` kinds so the MCP and screens share one door. Build only what is truly missing: create a custom audience. Test each once live (the code notes say none were). Reason: this is the single biggest reason the team still opens Ads Manager. Size: M (was L).
19. **"What is live right now" from `metaLive`** as a first-class screen fed by the live structure read, with the permission flag per account. Reason: Cole's stated ask. The read exists (`/api/meta/live`). Size: M (the screen belongs to the Ads audit; the data is ready).
20. **Meta pixel, dataset and catalog health card** on the Meta connection. Reason: we ask every client for pixel and catalog access and never look at them. Size: M.
21. **Meta account spending limit and billing status read.** Reason: replaces the hard-coded limits; Grunk hit its cap. Size: S.
22. **Stripe retainer status in Agency economics and on each client row** (paid, late, next invoice). Reason (corrected): the per-brand read exists (`readBilling`), it is just buried in Brand settings > About. Reuse it for an all-clients list. Size: S to M.
23. **Per-brand "client asks" inbox from the Slack index**, feeding Requests. Reason: the data is already stored for ever. Size: M.
24. **Triple Whale SQL screens**: product-level sales, refunds, discount code use. Reason: works today, no Shopify needed. Size: M.
25. **Clean up old access**: a list of GA4 properties, Google Ads accounts and Meta assets we can see that belong to no current brand, with "remove" steps. Reason: 5 or more past clients are still reachable. Size: S.

### Integrations we do not have, ranked by value for these brands

| Rank | Integration | Who needs it | What it unlocks | Size |
|---|---|---|---|---|
| 1 | **Shopify Admin, working** (the app, or a custom app per store as a stopgap) | every brand | Real orders and line items, discount codes, product and price edits, inventory for Stock, theme and page edits, sale banners and date flips from the Calendar. This is the gap behind most "done outside Locus" rows | L (mostly review, not code) |
| 2 | **TikTok Ads (finish the app)** | Dartee, Grunk, Lucky, Ice & Gold all show TikTok activity | Campaign level data and writes that are already coded | S once approved |
| 3 | **Attentive API or data export** | Ice & Gold | SMS and email sends, journeys, list growth. Fela asked for cart flows | M |
| 4 | **Google Merchant Center** | all with Google Shopping: golf, apparel, jewelry | Feed disapprovals, price and stock mismatches, a leak finder for Shopping | M |
| 5 | **Reviews: Okendo, Judge.me, Yotpo or Loox** | all; strongest for jewelry and pet | Review quotes straight into the brand brain and ad copy, star rating trend, review request flow health | M |
| 6 | **Subscriptions: Recharge or Shopify Subscriptions** | VetriPaws, Veterinary Formula, Dental Fresh, Party Patch | Subscriber count, churn, true LTV. Pet and consumables cannot be judged on first order alone | M |
| 7 | **Amazon Ads and SP-API** | Bonk now, Synergy brands likely | Amazon sales, ad spend and the halo from Meta. Today only an order count through Triple Whale | L |
| 8 | **Helpdesk: Gorgias or Shopify Inbox** | all during Black Friday | Ticket volume by reason, "where is my order" spikes, objections for copy, early warning on a bad offer or broken checkout | M |
| 9 | **Meta Conversions API and Events Manager diagnostics** | all | Tracking health without opening Events Manager. VetriPaws checkout tracking was an open question for two weeks | M |
| 10 | **Postscript** | any SMS brand not on Klaviyo or Attentive | Same as Attentive | M |
| 11 | **Shipping and 3PL: ShipStation, ShipBob or the Shopify fulfilment data** | all with order-by cutoffs | Order-by dates that are real, late shipment alerts, delivery cost for the P&L | M |
| 12 | **Pinterest and Microsoft Ads** | jewelry, apparel | Spend and results for channels that today only appear as a status link | M each |
| 13 | **Intelligems or Shoplift (price and page tests)** | Lucky, Grunk | Test results beside ad tests | S to M |
| 14 | **Whatnot and PostPilot** | Lucky only | Kept out on purpose (Locus is Mobius only). Listed so nobody re-asks | none |
| 15 | **Accounting: QuickBooks or Xero** | agency | Cashew covers it. Low value | none |

What to copy from WelLTV (the app Cole admires): one connection page per client where every tool is a row with a green or red dot, the last sync time and one button. Locus has the data for that row today. It is spread over five screens.

---

## Verification

Second pass by a skeptic agent, 2026-11-23. Every claim below was re-checked against the code in the worktree and, for live facts, against read-only Locus calls made today (`/api/integrations`, `/api/ask/access`, `/api/ask/connect`, `/api/connections`, `/api/smoke`, `/api/tiktok/status`, `/api/social/accounts` for Grunk, `locus_brands`, `locus_routes`). Wrong statements were fixed in place above and are marked "corrected".

### WRONG in the first pass (now fixed above)

| # | Claim | Verdict | What is true |
|---|---|---|---|
| 1 | "17 agency items" on the Integrations page | WRONG | 16. From code (`ah/integrations.js:83` to `:109`) and live (`/api/integrations` and the smoke check's `conn_state` both list 16). |
| 2 | "No create kind in `metawrite.js`"; Locus cannot create a campaign or ad set | WRONG | From code: `meta_create_campaign` (`ah/metawrite.js:775`), `meta_create_adset` (`:797`). `create_adset` is also a kind on `POST /api/meta/write` (`:1254`). No screen button calls them. Not tested live per the code notes. |
| 3 | "meta_write has no end_time kind"; dates cannot be set | WRONG | From code: `meta_schedule` (`:739`) sets start and end; kind `schedule` on `/api/meta/write` since 2026-10-27. The memory note is out of date. No screen button. |
| 4 | Audiences and exclusions cannot be done in Locus | PARTLY WRONG | From code: `meta_targeting` (`:690`) includes or excludes EXISTING custom audiences, ages, gender, countries, Advantage+ audience. Ask Locus only. Creating a new custom audience is not built (CONFIRMED). |
| 5 | Grunk: "a budget change or pause will be refused" | WRONG | From code: `metaCan` accepts MANAGE or ADVERTISE. Live: Grunk has ADVERTISE. Memory shows many Grunk writes through `meta_write`. Only Dental Fresh and Veterinary Formula (ANALYZE only, live) are refused. |
| 6 | "The only place that shows this is a route with no screen" | PARTLY WRONG | From code: Ads > Meta > Campaigns reads `/api/meta/live` and shows "Locus can only read this ad account" with the fix (`profit/v2.js:1315`). Every write card is refused with the fix first. CONFIRMED: `/api/ask/access` itself has no screen (no hit in `profit/`), and the Integrations card does not carry the level. |
| 7 | "Stripe: used only by New client", "used once per client" | WRONG | From code: Brand settings > About > Retainer billing (`profit/index.html:12069`; `ah/newclient.js:692` reads the subscription and the upcoming invoice, `:762` to `:771` move the billing day). The Ledger worker syncs Stripe charges too (`ledger/worker/src/worker.js:1890`). |
| 8 | "The smoke check covers only Meta, Asana and Slack tokens plus routes" | PARTLY WRONG | From code (`ah/smoke.js:168`) and live: it also runs the Integrations report and remembers each card's state (`conn_state`, 16 agency cards plus 13 cards for each of 11 brands) and flags a card that stops being ok. True part: only three tokens get a live call, and anything with no card is not watched. |
| 9 | "`ah/framesync.js` pulls files onto Pipeline cards" | WRONG | It pushes: keeps Frame in step with the card's versions. The pull is `POST /api/production/frame-pull` (`ah/boardauto.js`). |
| 10 | "Project link recorded on every brand I read" (Asana, Drive, Frame) | PARTLY WRONG | Live (`/api/smoke`): SpeedIn has none of the three. The other 10 are ok. |
| 11 | Studio > Connections holds OpenAI, Atria, Canva | INCOMPLETE | Also Higgsfield (`profit/studio.js:633`, `ah/studio-video.js:195`). See Missed. |

### CONFIRMED

From live data:
- Shopify: `not_connected` on all 12 active brands, one unmatched test store, no store address on Dental Fresh, SpeedIn, VetriPaws; Lucky has 12 old cohort months as of 2026-08-23.
- Meta levels: manage on Bonk, Dartee, Ice & Gold, Lucky, Party Patch (2 accounts), VetriPaws, Yak; advertise on Grunk; view on Dental Fresh and Veterinary Formula; The Golf Sock errors; SpeedIn has no ad account.
- Slack: the app is a member of all 21 brand channels; Lucky has no client channel; The Golf Sock has none.
- Triple Whale: no shop on Dental Fresh, SpeedIn, VetriPaws.
- Search Console missing on Bonk, Grunk, Dental Fresh, SpeedIn, VetriPaws. Google Ads direct missing on Ice & Gold, Yak, Veterinary Formula, Dental Fresh, VetriPaws, SpeedIn.
- Clarity connected only on Lucky, Grunk, VetriPaws. "Invited, your turn" on Ice & Gold, Veterinary Formula, Yak (Clarity) and SpeedIn, Veterinary Formula (Klaviyo).
- TikTok ads: `/api/tiktok/status` answers `app: false, connected: false`. TikTok posting keys are set (`/api/social/accounts` keys.tiktok true).
- Survey: off on all 11 brands (smoke state).
- Ice & Gold email card is "off" (Attentive, nothing credited).
- 13 Google Ads accounts and 20 GA4 properties visible; the pick list still holds past clients (lepickle, HTH Signs, Anvie, Ear-Goes, Lasting Portrait, My Instant IV, US Bullion Reserve, plus four unnamed ids).
- The Golf Sock is `active: true` in `locus_brands` and is read by `/api/ask/access` (so by the hourly partner sweep). It is skipped by the connect list and the smoke check by name. Whether the Meta sync still polls it: UNVERIFIED.

From code:
- `/api/ask/access` and the `write_access` tool have no screen.
- Client login: `agency: []`, pick lists emptied, level notes removed (`ah/brandguard.js:164`); may paste only drive, frame, klaviyo_key, clarity_token and the survey keys (`:181`). Both brandguard copies match on these lines.
- A client still reads team-only step text in the cards (steps are not filtered in `clientIntegrations`).
- The connect link skips email for Attentive brands (`ah/connect.js:98`).
- Shopify card text is stale (`ah/integrations.js:203`); the toml asks write scopes (`profit/shopify.app.toml:52`); the `ah/shopifywrite.js` header still says read only.
- Meta fix text lists no `ads_management` (`ah/integrations.js:83`).
- Frame "Used by: New client (the review project)" is stale. Stripe "Used by: New client only" is stale too.
- The Asana mirror switch sits on the Integrations page (`profit/index.html:12726`).
- Klaviyo key paste box in three places (drawer, ask-clients card, `profit/todo.js:67`).
- The older Shopify connections card still reads `/api/connections` (`profit/index.html:11999`, `:12440`).
- The Client access hint still says "read-only" (`profit/index.html:3732`).
- Platform status is open to a client login (`pulse` is not in `AGENCY_TABS`, `profit/index.html:5386`).
- Not on the Integrations page: Fireflies, Calendly, Google Calendar, YouTube, TikTok posting, Instagram and Facebook posting, Trybe key, Discord bot, Air, Cloudflare Stream, Supply, Ledger.
- Gmail is send only (`ah/mail.js:47`, and `ah/contract.js:195`, which the first pass did not list). Calendar is time blocks only (`ah/blocks.js:71`).
- No API call to Attentive, Postscript, Recharge, Okendo, Judge.me, Yotpo, Loox, Gorgias, Merchant Center, Pinterest, Snapchat, Microsoft Ads, Amazon Ads, Intelligems, QuickBooks. They appear only in knowledge text, help links or the status list.
- Frame comments are not read (was UNVERIFIED, now CONFIRMED).
- The Slack method list is right. Also used and not listed: `conversations.archive`, `conversations.kick`, `chat.deleteScheduledMessage`, `canvases.access.set`, `files.info`.
- Google scopes in code match the list (adwords, analytics.readonly, calendar.events, cloud-platform, drive, drive.readonly, gmail.send, webmasters.readonly, youtube.readonly, youtube.upload).

### UNVERIFIED (could not confirm either way)

- Fireflies and Calendly live state (no small read route; not on the Integrations report).
- Trybe key per brand, Discord bot per brand, social posting accounts on brands other than Lucky and Grunk (Grunk has none, live).
- "TikTok ads app was submitted for review on 2026-10-08": only in notes; live says no app id is set.
- Whether a client's Drive link opens for the client.
- Whether the client's Integrations page loses the Shopify install link because `/api/connections` is not on the client allowlist (it is not on `CLIENT_RULES`; the page reads it for `shopBy`).
- Whether any of the Meta build writes (create campaign, create ad set, schedule, targeting) has ever run live. The code notes say only mocks.
- Tables written and never read: not traced.

## Missed

Things in this area the first pass did not list. All from code unless marked live.

### Integrations that exist and were not in the inventory

1. **Higgsfield** (video AI). `api.higgsfield.ai`, key in `p_studio_cfg` `higgsfield_key`, connect modal in Studio > Connections (`profit/studio.js:633`, `:677`; `ah/studio-video.js`). Not on the Integrations page, not in the smoke check. It spends paid credits, so a dead key or an empty balance matters.
2. **Breezeway "headwinds" file** (public, no key). `headwinds.s3.us-east-1.amazonaws.com/cpa_z_data.json` (`ah/market.js:25`). Feeds the market line on the Day check.
3. **Web search and page reader for Ask Locus** (no key): `html.duckduckgo.com` and `r.jina.ai` (`ah/stratdata.js:94`, `:114`), plus Anthropic's own web search and fetch tools.
4. **Google Service Usage API**: Locus can switch on Google Cloud APIs for its own project (`POST /api/google/enable-apis`, `ah/google.js:240`). No screen.
5. **Cloudflare Images binding and the simpleicons CDN**: covers are resized by `IMAGES`; integration logos fall back to `cdn.simpleicons.org` (a third-party call from the Integrations page itself).
6. **A second Stripe reader**: the Ledger worker (see correction 7).
7. **Other workers that hold their own connections** and sit outside both Integrations pages: `mobius-ledger` (Stripe, its own Slack app "Cashew"), `mobius-supply` and `mobius-restock` (Lucky's Shopify app, hourly cron), the `mobius-slack` router. From the wrangler files.

### Write actions that exist and were not listed

8. **Slack writes for Ask Locus** (`ah/slackwrite.js`): make a channel, invite, edit, delete, pin, react, schedule a message.
9. **TikTok writes** (`ah/tiktokwrite.js`): status and budget. Never run live.
10. **`undo_change`** (`ah/extwrite.js`): one undo for Google, Shopify, Slack and TikTok writes through `p_ext_write`.
11. **Meta `meta_bid`** (bid strategy, cost cap, ROAS floor), `meta_copy_ad`, `meta_ad_copy`. Ask Locus, and the last two also as `meta_write` kinds.

### Routes with no screen (from `locus_routes` against a grep of `profit/`)

12. `GET /api/frame/access`, `GET /api/frame/audit`, `POST /api/frame/project-user`: who can see each Frame project, the audit log, add a person. This is the "clean up access" tool for Frame and nobody can open it.
13. `GET /api/google/probe`, `POST /api/google/match`: no direct button except "Check now".
14. `GET /api/ask/access` (GET report, POST grant, POST sweep): confirmed no screen.
15. `GET /api/meta-access` DOES have a screen the first pass missed: Agency settings > Clients, the "why can I not see all my ad accounts" link (`profit/index.html:12456`). It shows token type, scopes and reachable portfolios. This is a third "Meta health" view, separate from Integrations and from `/api/ask/access`.

### Label and view problems the first pass missed

16. **Stale page names inside the cards.** The Integrations notes say "Store > Website", "Store > Search", "Store > Customers" (7 places in `ah/integrations.js`; the live notes confirm). The menu calls these Money > Site, Money > Search, Money > Customers. The Google card says "Store > Website and Search". A person following the card cannot find the page.
17. **Stale page names in the smoke check.** Live `/api/smoke` lists "Home > Day check", "Home > Goals", "Store > Sales", "Creative > AI ads", "Settings > Connections", "Ads > Today". None match the current menu (Today > Day check, Money, Make > Studio, Integrations, Ads > Calls).
18. **The banner counts TikTok as a problem for ever.** `agOff` counts any agency card that is not ok (`profit/index.html:12658`). TikTok ads is "off" until the app exists, so the page can never say there is nothing to look at.
19. **Email card state "part"** (Veterinary Formula, live): Klaviyo revenue shows through Triple Whale but there is no key. The pill reads "Partly", the same word as TikTok through Triple Whale. Two meanings for one word.
20. **The Brand settings > Stock and factories hint** says "Stock is on for every brand with the Shopify app" (`profit/index.html:3729`). Zero brands have the app (live), yet Stock works for Lucky through Supply. The hint is wrong for every brand.
21. **A real failure sits in today's smoke run and nobody was told** (live): `/api/hub/live` timed out at 25 seconds for Dartee and Lucky (the "today live" top bar). The run recorded `posted: "nothing new a person can fix"`. Not an integration fault, but it shows the health view hides repeat failures.
22. **Client view of Studio > Connections**: UNVERIFIED whether a client login can open the OpenAI, Atria, Canva and Higgsfield connect modals. Those routes are not on `CLIENT_RULES` apart from `/api/atria/board`, so the buttons would fail, but they may still draw.

### Gaps to add to the "do not have" list

23. **Meta custom audience creation** (customer list, pixel Lead 30d, engagers). Memory shows this was done by hand or through the Meta MCP several times in November.
24. **Higgsfield balance and Atria credit read** on a card, so a paid tool running dry is seen before a job fails.
25. **Trybe**: an integration with a per-brand key and about 35 routes (`/api/trybe`), a bigger surface than Klaviyo, and it has no card. It should rank first in recommendation 12, not last.
