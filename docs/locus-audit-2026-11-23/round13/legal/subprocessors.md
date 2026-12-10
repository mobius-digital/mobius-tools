DRAFT written by an AI assistant on 2026-11-25. Not legal advice and not reviewed by a lawyer. Have a lawyer read it before anyone relies on it.

# [PRODUCT] sub-processors and connected platforms

This file has two parts.

- Part 1 is the page to publish at [SUBPROCESSORS URL].
- Part 2 is the evidence from the code, with file and line. It is internal. Do not publish it.

Paths: AH = `account-health/worker/src`. PW = `profit/worker/src`. FE = `profit/`.

---

# Part 1. The page to publish

Last updated: [DATE]

[COMPANY] uses the companies below to run [PRODUCT]. We tell account owners at least [30] days before we add or replace one. To get those notices, [subscribe here / email PRIVACY EMAIL].

## A. Sub-processors we choose

These process customer data for us on every account, or whenever the named feature is used.

| Company | What it does for us | What it receives | Where |
|---|---|---|---|
| Cloudflare, Inc. | Hosting, database, file storage, video delivery, job queues | All customer data. IP addresses of visitors | USA and its global network |
| Anthropic PBC | AI text: answers, drafts, summaries, reviews | The text, numbers and images needed for the request. This can include ad data, Slack text, meeting transcripts and survey answers | USA |
| OpenAI, L.L.C. | AI images and some AI text in the creative studio | Prompts, brand and product details, product images | USA |
| Google LLC (Gemini API) | AI that watches video, and AI video generation | Video files, prompts, brand and product details | USA |
| Higgsfield | AI image and video generation in the creative studio | Prompts, reference images | [CONFIRM COUNTRY] |
| Google LLC (sign in, Gmail, Drive, Calendar) | Sign in. Sending service email. File storage. Calendar events | User name, email, picture. Email recipients and content. Files. Event details | USA |
| Stripe, Inc. | Billing | Business name, billing email, address, tax id, plan. Card details go to Stripe directly | USA |
| ScrapeCreators | Reads public social media posts and profiles | Public post links and public handles. No customer personal data | [CONFIRM COUNTRY] |
| GitHub, Inc. (GitHub Pages) | Serves the app's web pages | IP addresses of visitors. No customer data | USA |
| [MAIL SERVICE, when chosen] | Sends service email | Recipient email, email content | [COUNTRY] |

## B. Platforms you connect

These are services you already use. You choose to connect them and you have your own agreement with each. [PRODUCT] reads from them, and writes to them when a person on your account applies a change.

| Platform | What [PRODUCT] reads | What [PRODUCT] can write, when a person applies it |
|---|---|---|
| Meta (Facebook, Instagram) | Ad accounts, campaigns, ads, creative, spend and results, change history, Pages and Instagram accounts | Pause or resume, budgets, new ads and creative, posts to a Page or Instagram account |
| Google Ads | Campaigns, spend, conversions | Pause or resume, budgets |
| Google Analytics 4, Search Console | Grouped traffic and search figures | Nothing |
| YouTube | Channel and video statistics | Video uploads |
| TikTok for Business, TikTok | Ad campaigns and results. Account name and video list | Video posts |
| Triple Whale | Store totals, attributed orders (order id, customer id number, total, products, source), ad attribution. Amazon and Attentive figures where Triple Whale has them | Nothing |
| Shopify | Orders, customer counts by month, products, stock, returns, reports | Product status, title, tags and price. Discount codes. Only if the store owner allows it |
| Klaviyo | Lists and segments with sizes, flows, campaigns and results | [Segments and flow status, when built] |
| Microsoft Clarity | Grouped page and click figures | Nothing |
| Fairing, KnoCommerce | Post purchase survey answers with order id and customer id number | Nothing |
| Slack | Messages in channels the app is in, user names and emails, files | Messages, files, channels, pins, reactions |
| Asana | Tasks, comments, projects | Tasks, comments, sections |
| Frame.io (Adobe) | Projects, folders, files, review links | Projects, folders, uploads |
| Canva | Designs and folders | Designs and uploads |
| Atria | Saved ad inspiration | Nothing |
| Fireflies.ai | Meeting transcripts, attendee names and emails | Nothing |
| Calendly | Bookings: invitee name, email, time | A webhook subscription |
| Google Drive, Google Calendar | Files and folders. Calendar events | Files, folders, events |
| Discord | Server members, messages in program channels | Posts, roles, channels |
| Trybe | Creator program: creators, videos, earnings | Nothing |
| Air | Shared asset collections | Nothing |

## C. Not used

[PRODUCT] does not use Plaid or any bank connection. It does not connect to Attentive or Amazon directly.

---

# Part 2. Evidence from the code (internal)

How to read it. VERIFIED means the line was read on 2026-11-25. "Shared key" means the code uses one credential of the seller for every brand today. "Per brand" means each brand pastes or grants its own.

## AI providers

**Anthropic.** VERIFIED. Host `api.anthropic.com` appears 29 times in more than 12 files, for example AH/worker.js:1141 (key header), AH/meetings.js:49 (meeting notes model), AH/buyerai.js, AH/checknow.js, AH/callscreen.js, AH/contract.js, AH/creative.js, AH/leaks.js, AH/boardauto.js, AH/actions.js, AH/assets.js, AH/blocks.js. Data: whatever the feature needs. Meeting transcripts up to 140,000 characters (AH/meetings.js:52, 99 to 103). Slack text, ad data, survey answers and brand notes through the Strategist. Why: all text AI. Shared key `ANTHROPIC_API_KEY`. Models named in code include Opus, Sonnet and Haiku.

**OpenAI.** VERIFIED. AH/stratmake.js:42, 142 to 143 (image generation and edits). PW/studio.js:29, 168 to 170 (images), 315 and 422 (chat completions). Data: prompts, brand and product details, product images. The key is stored in the database table `p_studio_cfg`, not as a server secret (round 12 security, finding 6).

**Google Gemini.** VERIFIED. AH/ideas.js:81, 451 to 463 (uploads a video file to Gemini's file store so the model can watch it), 581 (generation). AH/studio-video.js:27, 88, 114 (Veo video generation). Data: video files, prompts. Shared key `GEMINI_API_KEY`. UNVERIFIED: whether the key is on a paid tier. A free tier AI Studio key may allow Google to use the content to improve its products.

**Higgsfield.** VERIFIED. AH/studio-video.js:195 (`api.higgsfield.ai`), 198 to 213. AH/studio-ai.js:130. Data: prompts and reference images. Key stored in `p_studio_cfg`. UNVERIFIED: where Higgsfield processes data and its training terms.

## Hosting

**Cloudflare.** VERIFIED. D1 database `mobius-account-health` shared by both workers (AH wrangler.toml:23 to 25, PW wrangler.toml:15 to 17). R2 bucket (AH wrangler.toml:71 to 73, PW wrangler.toml:29 to 31). Queues (AH wrangler.toml:58 to 63). Images binding (AH wrangler.toml:77). Stream for video (AH/prodwork.js:1186 to 1194, 1371). Live check today: the database holds 121 tables and is about 389 MB.

**GitHub Pages.** VERIFIED in round 12 (`.github/workflows/publish-locus.yml`). Serves the static front end. Sees visitor IPs only. Round 12 recommends moving to Cloudflare Pages. If that happens, remove GitHub from the list.

**Public CDNs and Google Fonts.** VERIFIED. FE pages load fonts from `fonts.googleapis.com` and `fonts.gstatic.com` and a script from `cdnjs.cloudflare.com`. These see visitor IPs. They are named in the privacy policy, section 11, not as sub-processors. A lawyer should say whether that is enough.

## Ad platforms

**Meta.** VERIFIED. `graph.facebook.com` in AH/worker.js, AH/metawrite.js:37, AH/metaaccess.js, AH/social.js, AH/socialpost.js, AH/buyerai.js, AH/asana-brand.js. Reads insights, ads, creative, activity history. Writes through AH/metawrite.js (pause, resume, budgets, ad creation, copies, images, videos). Posts to Pages and Instagram through AH/socialpost.js:119 to 128. Shared key: one system user token `META_TOKEN` (AH/integrations.js:83). No Facebook Login flow exists in the code (grep for `dialog/oauth`: zero hits).

**Google Ads.** VERIFIED. AH/google.js:30, 47 (`googleads.googleapis.com`, API v25). Shared: one service account acting as the owner through domain wide delegation, one manager account id in config (AH/google.js:1 to 30). Access level today is "Explorer" at 2,880 operations a day per `account-health/CLAUDE.md`:1240 and AH/google.js:258. UNVERIFIED against the live API Center.

**GA4 and Search Console.** VERIFIED. AH/google.js:28 to 29. Same service account.

**TikTok.** VERIFIED. Ads: AH/tiktok.js:17, 30 (`business-api.tiktok.com`), tokens in `settings.tiktok_tokens` (AH/tiktok.js:12). Posting: AH/socialpost.js:50, 133 (`open.tiktokapis.com`, scopes `user.info.basic, video.upload, video.publish, video.list`). The ads app is still waiting on TikTok review per the owner's notes. UNVERIFIED live.

**Amazon.** VERIFIED that there is no direct connection. No Amazon API host in either worker. Amazon orders and ad figures come from Triple Whale's tables (AH/worker.js:3398 to 3404).

## Store, email, analytics

**Triple Whale.** VERIFIED. AH/worker.js:1568 (orders with journeys), 1826 (summary), AH/stratdata.js:17 (SQL). Shared key `TW_API_KEY`. This is the source of the `tw_orders` table.

**Shopify.** VERIFIED. PW/shopifyapp.js, PW/shoptoken.js:19 to 33, PW/worker.js (webhooks near 2005 to 2019), AH/shopifywrite.js:1 to 17. Scopes in FE/shopify.app.toml: six read scopes required, `write_products` and `write_discounts` optional. Per store token in `p_shopify`.

**Klaviyo.** VERIFIED. AH/klaviyo.js:15, AH/klaviyowrite.js:88 to 108. One private key per brand, stored in `p_br_doc` (AH/klaviyo.js:7 to 8). Reads lists, segments with counts, flows, campaigns, metrics. A grep for the profiles endpoints found none, so no list members are read. That grep is the only check.

**Attentive.** VERIFIED that there is no direct connection. AH/klaviyo.js:449 says so in words. Figures come from Triple Whale by link tag (AH/integrations.js:147, 240, 290).

**Microsoft Clarity.** VERIFIED. AH/clarity.js:4 to 20. Per brand token. Grouped figures only. The API gives no recordings.

**Fairing and KnoCommerce.** VERIFIED. AH/survey.js:7 to 29, table definition at 45 to 47 with `order_id`, `customer_id`, `answer`, `other_text`. Per brand keys. Live check today: the table `survey_responses` does not exist in the live database yet, so no brand has synced a survey.

## Work tools

**Slack.** VERIFIED. `slack.com/api` in AH/worker.js, AH/slackindex.js, AH/standing.js, AH/mcp.js, AH/ideas.js, AH/newclient.js, AH/extwrite.js, AH/asana-brand.js. Index table `slack_msg` (AH/slackindex.js:29 to 31). Shared: one bot token and the owner's personal user token (AH/mcp.js:174). Live check today: 11,053 indexed messages, the oldest from 2025-10-09.

**Asana.** VERIFIED. AH/asana-brand.js:32, AH/calendar.js:201, 329. Shared: the owner's personal token `ASANA_TOKEN`.

**Frame.io (Adobe).** VERIFIED. AH/frame.js:34 to 35 (Adobe sign in and Frame API v4). OAuth client and tokens in `p_studio_cfg`.

**Canva.** VERIFIED. PW/studio.js:479, 499 to 534.

**Atria.** VERIFIED. AH/atria.js:26 to 29. OAuth to Atria's MCP server.

**Fireflies.** VERIFIED. AH/meetings.js:50, 98 to 99. Pulls id, title, date, organiser email, attendees with emails, and every sentence with the speaker's name. The full transcript is sent to Anthropic. The `p_meeting` table has no transcript column (live schema read today: it stores `attendees_json`, `notes_json`, `result_json`). Live: 81 meetings. NOT checked: whether any other table keeps transcript text.

**Calendly.** VERIFIED. AH/calendly.js:1 to 16. One webhook on the owner's Calendly. Invitee email is matched to a new client's contact.

**Google Drive, Gmail, Calendar.** VERIFIED. Drive: AH/metawrite.js:40 to 41, AH/newclient.js:222 to 223, AH/contract.js:284, AH/assets.js:24, AH/asana-brand.js:162, AH/allwrite.js:18. Gmail send as the owner: AH/mail.js:39 to 47, AH/contract.js:193, AH/newclient.js:418. Calendar: AH/blocks.js:20. All through the service account acting as the owner.

**YouTube.** VERIFIED. AH/socialpost.js:176 (scopes), 201, 377, 518. AH/social.js:116. This is the only Google feature that uses a per account OAuth grant today.

**Stripe.** VERIFIED. AH/newclient.js:463 to 513, 762. Today it creates the seller's own retainer invoices only: products, customers, subscriptions, invoice items, a webhook endpoint. There is no product billing.

**Discord.** VERIFIED. PW/discord.js:27, AH/trybe.js:307, 436. One bot token for the agency. Member table `p_dc_member` with `discord_id`, `username`, `name` (AH/trybe.js:1155).

**Trybe.** VERIFIED. AH/trybe.js:27 (`api.jointrybe.com`). Creator table with name, avatar, earnings (AH/trybe.js:45 to 48).

**ScrapeCreators.** VERIFIED. AH/social.js:25, 87. AH/ideas.js:82, 419. Sends a public post link or handle. Shared key `DOWNLOADER_KEY`.

**Air.** VERIFIED. AH/assets.js:45, 65. Reads a public share link's contents.

## One client's own systems (not product sub-processors)

VERIFIED. The code calls one client's own creator app and its Supabase database (AH/ideas.js:59 to 63, 110 to 113; AH/trybe.js:336, 393). This is a per client integration. It must not ship in a sold product, or it must become a normal connection. It is not listed in Part 1.

## Plaid

VERIFIED. The word appears only under `ledger/` (ledger/worker/src/worker.js, ledger/worker/src/controller.js, ledger/lg-books.js, ledger/lg-settings.js, ledger/worker/wrangler.toml). Neither product worker mentions it. The Ledger is the owner's private bookkeeping tool. It is **not in scope** for [PRODUCT]. The Ledger also asks Google for `gmail.readonly` and `drive.readonly` (ledger/worker/src/gmail.js:15, ledger/worker/src/drive.js:15). If the Ledger shares a Google Cloud project with the product, those scopes show on the same consent screen. See `approvals.md`, Google section.

## Personal data stored in the database (the map)

Sources: round 12 `unthought.md` B3, round 12 `security.md` finding 16, the code, and read only counts from the live database on 2026-11-25. No row contents were read.

1. **Order rows.** Table `tw_orders`: brand, order id, customer id number, date, total, currency, products, source (AH/worker.js:1599; live schema read). No name or email column. Live: 53,830 rows, 44,823 different customer ids, from 2025-09-01. A customer id is personal data under GDPR even with no name beside it. Table `tw_order_touch` links an order id to ad ids (AH/worker.js:1780).
2. **Slack text.** Table `slack_msg`: channel, time, user id, display name, text, file names, brand (live schema read). Live: 11,053 rows. Free text can hold anything.
3. **Meetings.** Table `p_meeting`: title, time, organiser, attendees (names and emails), notes, result. Live: 81 rows. Table `p_call` holds call screens with who started and finished them.
4. **User emails.** Team and client logins are kept in JSON inside the `settings` table (`allowedEmails`, `clientUsers`, `userBrands`; round 12 security, sections 1 and 2). Not read for this draft, by rule. Request rows carry `by_email` and `by_name` (`p_request`). Social connections carry `connected_by`.
5. **Signed agreements.** Table `p_contract`: client name, client email, client IP, browser, signed time, and the provider's name and IP. Live: 3 rows.
6. **Survey answers.** Table `survey_responses` (AH/survey.js:45). Not created in the live database yet.
7. **Creators.** `p_trybe_creator` (name, avatar, earnings), `p_dc_member` (Discord id, username, name).
8. **Ad change history.** Table `activities` has an `actor` column: the person's name from Meta's change log.
9. **Onboarding answers and voice interviews.** `p_br_onboard` and related brand tables. Free text.
10. **Tokens (not personal data, but sensitive).** `p_shopify`, `p_studio_cfg`, `social_account.token_json`, `p_br_doc`, several `settings` keys. Stored as plain text (round 12 security, finding 6).
