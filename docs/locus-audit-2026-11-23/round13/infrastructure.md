# What Locus runs on (checked 2026-11-25)

Read from every wrangler config, both GitHub workflows, DNS lookups, the GitHub API and the mail code. Never commit this file.

## The short version

- Screens (the app people open): GitHub Pages. Free. Two public repos.
- Brains and data (workers, database, files, queue): Cloudflare. About $5 a month plus small usage.
- Code: GitHub, public repo `mobius-digital/mobius-tools`.
- Mail: Cole's own Gmail through Google Workspace. No mail service.
- Supabase: NOT used by Locus. Only Lucky Golf's own creator app uses it; Locus writes angles into it for Lucky.
- Resend: NOT used anywhere. No SendGrid, Postmark or Mailgun either.
- DNS: Google Cloud DNS (the old Google Domains nameservers), registrar Squarespace. Not on Cloudflare. The DNS move plan in the repo was never done.

## Piece by piece

GitHub Pages (VERIFIED by API and DNS)
- `tools.go-mobius-digital.com` is this repo's Pages site, built from `main`, whole repo root.
- `locus.go-mobius-digital.com` is a second Pages site in a second PUBLIC repo, `mobius-digital/locus`. The `publish-locus.yml` job copies the WHOLE repo into it on every push to main (everything except .git, .github, node_modules).
- So the code and client notes are public three ways: the main repo, the locus repo, and as files on both live sites.

Cloudflare (VERIFIED from configs; plan level inferred)
- Nine workers: mobius-account-health (the main brain: Meta sync, AI, Slack, crons, sign-in), mobius-profit (money math and most page data), mobius-ledger, cashew, cashew-slack, mobius-slack (Slack button router), mobius-supply, mobius-restock, launch-calendar (the old Lineup app).
- Four D1 databases: mobius-account-health (shared by the two Locus workers, 121 tables), marketing-hub, mobius-ledger, mobius-supply.
- Two R2 buckets: mobius-amb-media (ad covers, clips, Studio images, reports) and mobius-ledger-receipts.
- One queue (mobius-ideas), two KV stores, the Images binding.
- Three cron triggers on account-health, more on ledger, restock and the calendar. The code sets the 10,000 call limit, which only the paid Workers plan allows, so the account is on Workers Paid ($5 a month). NOT VERIFIED: the actual bill. Look at dash.cloudflare.com > Billing.
- Workers deploy themselves from GitHub on a push to main (`deploy-workers.yml`), only the folders that changed.

Mail (VERIFIED, `account-health/worker/src/mail.js`)
- Every client email (welcome, agreement, amendment, invite) is sent as Cole from his Gmail through a Google service account with domain-wide delegation. DMARC is `p=none`.
- Fine for an agency. Not fine for a product: product mail must come from the product's own domain through a mail service. Decide with the name.

Outside services Locus calls (VERIFIED by search; file counts in brackets)
- AI: Anthropic (32), OpenAI images (3), Google Gemini video reading (3).
- Data: Triple Whale (16), Meta (12), Google Ads / GA4 / Search Console, Klaviyo (69), TikTok, Amazon, Shopify, Microsoft Clarity, Fairing, KnoCommerce.
- Work: Slack (15), Asana (5), Frame.io (18), Google Drive and Gmail, Fireflies (15), Calendly (7), Atria (15), Canva, Discord.
- Money: Stripe (3 files; bills agency retainers only, not the product), Plaid (Ledger only).

## What it costs today

- GitHub: $0 (Free org, public repos).
- Cloudflare: about $5 a month.
- Everything else is the AI and data bills, not hosting.

## Making the code private: the two routes

Fact (VERIFIED on GitHub's own pages): on GitHub Free, making a repo private UNPUBLISHES its Pages site at once. On GitHub Team ($4 per person per month) Pages on a private repo is included and the site stays public.

Route A: pay GitHub Team, flip both repos to private.
- Cost: $4 x people in the org a month. NOT VERIFIED how many seats the org has (the API needs an admin scope). If it is Cole plus 3, that is $16 a month.
- Same day, nothing moves.
- Does NOT stop the live sites serving the whole repo as files. That needs the publish job narrowed too.

Route B (recommended): move the site to Cloudflare, then flip to private on the free GitHub plan.
- Cost: $0 extra. Static files on Cloudflare are free and unlimited.
- Gives what GitHub Pages cannot: security headers (the Content-Security-Policy on the fix list), one vendor for site and workers, a real app address later (app.name.com) with no second repo trick.
- Work: a deploy job that copies only the app folders to Cloudflare, add the two custom domains, change two DNS records (CNAME at Google Cloud DNS; mail records untouched), then make both repos private and delete the `locus` repo. Half a day, plus a test of every share link, the Shopify app redirect and the Slack "Open in Locus" buttons.

## Black Friday risk

- Flipping either repo to private today on the Free plan takes the live app down in the middle of the sale. Do not.
- Changing what the publish job copies can drop a folder the live app loads. Do not before Dec 1.
- Changing DNS the day before the sale: do not.
- Safe now: nothing here touches the live site. The Cloudflare site can be built beside the live one on a test address and switched on Dec 1.

## Recommendation

Route B on Dec 1. Until then leave the repos as they are and commit nothing sensitive. If Cole wants the code private this week regardless, Route A works the same day for about $4 a person and is his click on github.com > mobius-digital > Settings > Billing; Route B can still follow.

## Needs Cole

1. Pick A (pay now) or B (free, Dec 1). Recommendation: B.
2. Open Cloudflare billing once and read the last invoice so the real number is known.
3. Nothing else.
