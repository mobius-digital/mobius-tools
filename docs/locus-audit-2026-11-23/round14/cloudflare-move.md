# Moving the app's screens from GitHub Pages to Cloudflare (prepared 2026-11-25, fact checked the same day, nothing switched)

Never commit this file. Nothing was created on Cloudflare, no DNS was changed, no workflow was edited.

## The answer in six lines

1. Use Cloudflare Pages: two small projects, files uploaded by a GitHub job. Not Workers static assets yet.
2. Why: a Worker can only answer on a domain whose DNS lives at Cloudflare. Ours lives at Google. Pages works with "change two records, leave mail alone".
3. No code has to change. Both addresses stay the same, so share links, Slack buttons, email links, sign-in and the phone app keep working.
4. The job uploads only the app's own files. Today both live sites serve the whole repo: worker source, client notes and the Cloudflare account id included.
5. Build and test on a Cloudflare test address Dec 1, switch the two records Dec 2 or 3 at a quiet hour, make the repos private a week later.
6. Rollback is one step: point the record back at GitHub. That works until the repos go private.

What the fact check changed (12 claims re-checked, 6 corrected): the biggest open risk got smaller (live Cloudflare Pages sites do keep `?t=` on the `.html` jump), the Cloudflare account id IS in the repo, the upload is about 435 files and 19 MB (not 900 and 25), Locus address hits are 80 (not 60), six file:line cites were off by a few lines, and "500 deploys a month" is really "500 builds".

## 1. How it is served today

Round 13 already covers: two public repos, GitHub Pages, whole repo copied. New here:

- [Checked: VERIFIED] `tools.go-mobius-digital.com` and `locus.go-mobius-digital.com` are both CNAMEs to `mobius-digital.github.io`, TTL 4 hours (14400). Nameservers `ns-cloud-e1..e4.googledomains.com`. 5 Google MX rows, SPF, DMARC `p=none`, all TTL 4 hours. No CAA record, so nothing blocks Cloudflare from issuing a certificate. (dns.google lookups, read today)
- [Checked: VERIFIED] Registrar is Squarespace Domains II LLC, domain expires 2027-01-10. (rdap.verisign.com, read today)
- [Checked: VERIFIED] GitHub Pages settings: `mobius-tools` builds from `main` root, `locus` from `gh-pages`; both public, 0 forks, HTTPS on. (`gh api repos/.../pages`, read today)
- [Checked: CORRECTED line numbers] The copy line is `publish-locus.yml:32` (was cited as 31) and the home page jump is `publish-locus.yml:34-39` (was 33-37). What they do is as described.
- [Checked: VERIFIED] What leaks, each returned 200 today:
  - `https://tools.go-mobius-digital.com/account-health/worker/wrangler.toml`
  - `https://locus.go-mobius-digital.com/profit/worker/src/worker.js`
  - `https://locus.go-mobius-digital.com/profit/CLAUDE.md`
  - `https://tools.go-mobius-digital.com/docs/angles-dartee.md` (808 files under docs/ on main, counted with `git ls-tree`)
- Headers GitHub sends: `Cache-Control: max-age=600`, `Access-Control-Allow-Origin: *`, no security headers. VERIFIED (curl today).
- Behaviours the app leans on, all VERIFIED by curl today:
  - `/profit` jumps to `/profit/` (301).
  - `/profit/r` and `/profit/r.html` both answer 200.
  - `/profit/Index.html` is 404: paths are case sensitive.
  - `/angles/<new slug>` answers 404 with the root `404.html`, which turns itself into the creator page (`404.html:10-13`). 8 brands have their own folder under `angles/`.

## 2. Workers or Pages: what Cloudflare says today

- [Checked: VERIFIED] developers.cloudflare.com/pages/ carries a banner: "Are you sure you want to use Pages?" ... "It is Cloudflare's primary platform for building applications. Start new projects with Workers."
- [Checked: VERIFIED] developers.cloudflare.com/workers/static-assets/migration-guides/migrate-from-pages/ : "Unlike Pages, Workers does not support any domain whose nameservers are not managed by Cloudflare." Custom domains outside Cloudflare zones: Workers no, Pages yes. `_headers` and `_redirects` work in both.
- [Checked: VERIFIED] developers.cloudflare.com/pages/configuration/custom-domains/ : for a subdomain on outside DNS, add the domain in the Pages project first, then CNAME to `<project>.pages.dev`. CNAME first can give a 522 error. (An apex domain would need Cloudflare nameservers; we only move two subdomains.)
- NOT RE-CHECKED today: the Apr 8 2025 Cloudflare blog line that Pages "will continue to be supported", and the Workers custom-domains page ("An active Cloudflare zone").

| | Pages (now) | Workers static assets |
|---|---|---|
| DNS change | two CNAME records | move the whole domain's nameservers |
| Mail at risk | no | yes, every mail row is re-typed |
| Cloudflare's pick for new projects | no (supported) | yes |
| Cost | $0 | $0 |

Decision: Pages now. When the product gets its own domain, put that domain's DNS on Cloudflare from day one and serve it from a Worker. Round 13 said "move the site to Cloudflare" without naming the product; the Workers route does not fit "two DNS records".

## 3. Keeping the GitHub behaviours on Cloudflare Pages

| Behaviour | On Cloudflare Pages | Status |
|---|---|---|
| Folder index, `/profit` to `/profit/` | same | VERIFIED in docs (serving-pages) |
| `404.html` for `/angles/<slug>` | Pages walks up to the nearest `404.html`. Keep the root `404.html`, or Pages switches to single page app mode and serves the home page for everything | VERIFIED in docs |
| `r.html?t=...` links | Pages jumps `/x.html` to `/x`. Every share link ever sent ends in `.html?t=` | [Checked: CORRECTED] was "NOT VERIFIED". The docs are silent, but three live Pages sites keep the query today: `hono.pages.dev/index.html?t=abc123` answers 308 to `/?t=abc123` (same on astro.pages.dev and vitepress.pages.dev). Only seen on `index.html`, not on a page like `r.html`, so it stays test number one. If it fails: a tiny Pages Function, or the Workers route with `html_handling: "none"` |
| Case sensitivity | docs silent | NOT VERIFIED, test that `/profit/Index.html` is 404 |
| Cache | `public, max-age=0, must-revalidate`. A deploy shows at once (GitHub holds 10 minutes) | VERIFIED in docs and on a live Pages site |
| `Access-Control-Allow-Origin: *` | added by default, same as GitHub | VERIFIED in docs and on a live Pages site |
| Security headers | a `_headers` file, up to 100 rules | VERIFIED (pages/platform/limits) |
| Signed-in sessions, phone app | stored in the browser per address. Addresses do not change, so nobody is signed out | VERIFIED from code (`hq/index.html:180`) |
| Offline shell | `profit/sw.js:12` caches `./index.html`, which Pages will jump to `./`. Likely harmless (`sw.js:33-35` re-saves the page on every online open) | NOT VERIFIED, test the installed phone app in airplane mode |
| `.md` turned into `.html` on tools (Jekyll) | gone | NOT RE-CHECKED |

The `_headers` file to start with (written by the job):

```
/*
  Strict-Transport-Security: max-age=86400
  Permissions-Policy: camera=(), geolocation=(), payment=()
  Content-Security-Policy-Report-Only: default-src 'self'; script-src 'self' 'unsafe-inline' https://accounts.google.com https://cdnjs.cloudflare.com https://cdn.jsdelivr.net https://cdn.tailwindcss.com https://cdn.plaid.com https://www.clarity.ms; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src * data: blob:; media-src * blob:; connect-src 'self' https://*.mobius-digital.workers.dev https://accounts.google.com; frame-src *; frame-ancestors 'self'
/profit/*
  X-Robots-Tag: noindex
/onboard/*
  X-Robots-Tag: noindex
/yourads/*
  X-Robots-Tag: noindex
```

The Content-Security-Policy is Report-Only: it blocks nothing and only writes to the browser console. Read the console for a week, tighten, then drop "-Report-Only". The origin list is a first draft, NOT a tested policy.

## 4. What the live app loads (the allow-list)

Root files: `index.html`, `404.html`, `favicon.ico`, `favicon.png`, `mobius.css`, `sheet.css`, `sheet.js`, `tiktokQpOwCauPh3fK5hvRIsbCl3ni8M1JVEY7.txt` (TikTok's domain proof, must stay at the root).

Folders: `profit`, `angles`, `onboard`, `yourads`, `brand`, `privacy`, `legal`, `roas-calculator`, `hq`, `ledger`, `supply`, `ask`, `icons`, `logo`, `oauth`, `pulse`, `2026-q4-playbook`, plus the single file `account-health/index.html`.

Why the less obvious ones (cites VERIFIED today): emails load `brand/mobius-logo-email.png` (`mail.js:16`). Slack avatars load `/favicon.png` (`account-health worker.js:6008`) and `/logo/cashew/icons/icon-512.png` (`ledger worker.js:690`). YouTube sign-in returns to `/oauth/google/`. Shopify's listing names `/privacy/` (`profit/SUBMISSION.md:230`).

Never uploaded: `docs/`, `marketing-hub/`, `motion/` (100 files, 36 MB, VERIFIED), `motion-reference/`, `launch-calendar/`, `slack-router/`, `.claude/`, `.github/`, `CNAME`, `README.md`, `DNS-*.md`, everything else in `account-health/`.

Stripped from inside the app folders, because worker source sits inside them (VERIFIED on main: `profit/worker` 127 files, `ledger/worker` 30, `ledger/hub` 2, `ledger/slack` 2, `supply/worker` 4, `supply/engine` 3, `supply/db` 1):
- folders named `worker`, `engine`, `hub`, `slack`, `db`, `scripts`, `source`, `plans`, `client-reports`, `__pycache__`, `node_modules`
- files ending `.md .toml .py .pyc .sql .mjs .cjs .ps1 .sh .src.js`, `.env*`, `.dev.vars`, `.gitignore`, `package*.json`

`profit/v5` is not on main yet (0 files there today). It rides along inside `profit/` once merged; its `.md` files are stripped by the rule above.

[Checked: CORRECTED] Size after stripping: about 435 files and 19 MB on main today (was "about 900 files, about 25 MB"; that count likely included the unmerged v5 folder). Biggest file 1.1 MB (`profit/index.html`). Limits: 20,000 files and 25 MiB a file on the free plan [Checked: VERIFIED, pages/platform/limits].

## 5. Every hard-coded address in the code

- [Checked: CORRECTED] `tools.go-mobius-digital.com`: 70 hits in 44 files (VERIFIED). `locus.go-mobius-digital.com`: 80 hits in 57 files (was "about 60"). `github.io`: 1, a note in `DNS-BEFORE-MOVE.md:65`. Counted with `git grep`, docs/ left out.
- [Checked: CORRECTED] "No code checks location.hostname" was wrong as written. 17 app files check it, but only to spot localhost. One file checks the real address: `ledger/lg-edition.js:176` matches the page's host against a list that holds `https://tools.go-mobius-digital.com/ledger/`. On the real address nothing changes. On the `pages.dev` test address the Ledger will not recognise which books it is, so judge the Ledger after the switch, not on the test address.
- VERIFIED: no worker reads the Origin header (grep, 0 hits); the workers answer `Access-Control-Allow-Origin: *`.

Because the two hostnames do not change, none of these need an edit. Listed so they can be tested. [Checked: 30 cites opened; all correct except the ones marked CORRECTED]

| Kind | Address | Where |
|---|---|---|
| Slack "Open in Locus" buttons | `locus.../profit/?open=...` | `account-health/worker/src/worker.js:123, 1252, 3448`, `moved.js:32`, `profit/worker/src/worker.js:26`, `supply/worker/src/worker.js:313` |
| Client "Your ads" link | `locus.../yourads/?t=` | `newclient.js:930`, `worker.js:9036` (CORRECTED, was 9037) |
| Creator page | `locus.../angles/<slug>/` | `trybe.js:462, 504, 678`, `profit/amb.js:27` |
| Report and share pages | `profit/r.html?t=`, `s.html?t=`, `share.html?s=`, `review.html?t=` | profit workers and `profit/calc.js:720` (built from the page's own address, not hard coded) |
| Onboarding and signing | `tools.../onboard/?t=`, `sign.html?t=`, `voice.html?t=`, `connect.html?c=` | `newclient.js:55, 598, 1180`, `contract.js:31`, `profit/worker/src/brand.js:475, 487`, `profit/brand.js:27, 2037` |
| Ledger and Supply | `tools.../ledger/`, `tools.../supply/` | `ledger/worker/src/worker.js:1803`, `ledger/hub/src/worker.js:21`, `supply/worker/src/worker.js:311` |
| Google sign-in | allowed origins are the two hostnames | client id at `hq/index.html:178` (CORRECTED, was 177) and `profit/index.html:3073` |
| YouTube connect | Google returns to `tools.../oauth/google/`, which forwards to the worker (`oauth/google/index.html:9`) | exact registered form NOT VERIFIED (a Cloudflare variable, `socialpost.js:179`) |
| Shopify app | app URL `profit/shopify.app.toml:22`, 5 webhooks `:36-53`, callback `:85` (CORRECTED, was 24, 38-56, 88). All on `mobius-profit.mobius-digital.workers.dev` | not touched by this move |
| Slack interactivity | the `slack-router` worker on workers.dev | not touched |

Note: the worker.js line numbers above are from this branch and match main today, except where corrected. They drift with every worker edit.

## 6. The plan, step by step

### Step 0. Before the sale ends: nothing
Black Friday starts Nov 26. No workflow edit, no DNS, no repo setting until Dec 1.

### Step 1. Two Pages projects (Claude, with the existing Cloudflare key; or the owner in the dashboard)
Two projects, because the two addresses show a different home page and Pages cannot vary a page by hostname.

```
npx wrangler pages project create mobius-tools-site --production-branch main
npx wrangler pages project create mobius-locus-site --production-branch main
```

Settings: Direct Upload (Cloudflare never reads the repo), no build command, no Functions. Test addresses: `mobius-tools-site.pages.dev` and `mobius-locus-site.pages.dev`. Both names do not resolve today (dns.google answers "no such name"), so they look free; NOT VERIFIED until created. If Cloudflare adds a suffix, the real name is what goes into DNS.

For later, the Workers version (only once a domain's DNS is on Cloudflare):

```jsonc
// wrangler.jsonc
{ "name": "locus-site", "compatibility_date": "2026-11-25",
  "assets": { "directory": "./site", "html_handling": "none", "not_found_handling": "404-page" } }
```

### Step 2. The deploy job (new file `.github/workflows/publish-site.yml`, written as a PR after Dec 1)

```yaml
name: Publish site
on:
  push:
    branches: [main]
    paths-ignore: ['docs/**', '**/worker/**', '**/*.md', 'marketing-hub/**', 'motion/**']
  workflow_dispatch:
    inputs:
      branch: { description: 'main = live, anything else = a test address', default: 'main' }
jobs:
  publish:
    runs-on: ubuntu-latest
    if: ${{ github.repository == 'mobius-digital/mobius-tools' }}
    permissions: { contents: read }
    steps:
      - uses: actions/checkout@v4
      - name: Build the site from the allow-list
        run: |
          set -euo pipefail
          S=/tmp/site; mkdir -p $S/account-health
          cp index.html 404.html favicon.ico favicon.png mobius.css sheet.css sheet.js tiktok*.txt $S/
          cp account-health/index.html $S/account-health/
          for d in profit angles onboard yourads brand privacy legal roas-calculator hq ledger supply ask icons logo oauth pulse 2026-q4-playbook; do
            rsync -a \
              --exclude 'worker/' --exclude 'engine/' --exclude 'hub/' --exclude 'slack/' --exclude 'db/' \
              --exclude 'scripts/' --exclude 'source/' --exclude 'plans/' --exclude 'client-reports/' \
              --exclude '__pycache__/' --exclude 'node_modules/' \
              --exclude '*.md' --exclude '*.toml' --exclude '*.py' --exclude '*.pyc' --exclude '*.sql' \
              --exclude '*.mjs' --exclude '*.cjs' --exclude '*.ps1' --exclude '*.sh' --exclude '*.src.js' \
              --exclude '.env*' --exclude '.dev.vars' --exclude '.gitignore' --exclude 'package*.json' \
              "$d" $S/
          done
          cat > $S/_headers <<'H'
          (the block from section 3)
          H
      - name: Refuse to publish anything that is not the app
        run: |
          set -euo pipefail
          bad=$(find /tmp/site \( -path '*/docs/*' -o -path '*/worker/*' -o -path '*/memory/*' -o -name '*.md' -o -name '*.toml' -o -name '*.sql' -o -name '*.py' -o -name '.env*' -o -name 'CLAUDE*' -o -name 'wrangler*' \) | head -20)
          [ -z "$bad" ] || { echo "Blocked files:"; echo "$bad"; exit 1; }
          n=$(find /tmp/site -type f | wc -l); echo "$n files"; [ "$n" -gt 300 ] && [ "$n" -lt 5000 ]
      - name: Upload the tools site
        env: { CLOUDFLARE_API_TOKEN: '${{ secrets.CLOUDFLARE_API_TOKEN }}', CLOUDFLARE_ACCOUNT_ID: '${{ secrets.CLOUDFLARE_ACCOUNT_ID }}' }
        run: npx --yes wrangler@4 pages deploy /tmp/site --project-name=mobius-tools-site --branch=${{ github.event.inputs.branch || 'main' }}
      - name: Upload the Locus site (same files, the home page jumps to /profit/)
        env: { CLOUDFLARE_API_TOKEN: '${{ secrets.CLOUDFLARE_API_TOKEN }}', CLOUDFLARE_ACCOUNT_ID: '${{ secrets.CLOUDFLARE_ACCOUNT_ID }}' }
        run: |
          cat > /tmp/site/index.html <<'HTML'
          <!doctype html><meta charset="utf-8"><title>Locus</title>
          <meta http-equiv="refresh" content="0; url=/profit/">
          <script>location.replace('/profit/' + location.search + location.hash);</script>
          <a href="/profit/">Open Locus</a>
          HTML
          npx --yes wrangler@4 pages deploy /tmp/site --project-name=mobius-locus-site --branch=${{ github.event.inputs.branch || 'main' }}
```

Notes on the job:
- The list is copy-in. A new folder stays private until someone adds it. The second step fails the run if a doc, a worker file or a notes file slips in. The file count guard (300 to 5,000) fits today's count of about 435.
- The Locus home page is the same four lines `publish-locus.yml:35-38` writes today.
- Key: the `CLOUDFLARE_API_TOKEN` secret was made from the "Edit Cloudflare Workers" template (`deploy-workers.yml:8-10`, VERIFIED). NOT VERIFIED that it includes "Cloudflare Pages: Edit"; if `wrangler pages project list` is refused, the owner edits the key.
- [Checked: CORRECTED] The account id IS in the repo: `ledger/hub/wrangler.toml:6` and `ledger/worker/wrangler.toml:4` (was "not in any wrangler.toml"). So the `CLOUDFLARE_ACCOUNT_ID` secret can be filled from there without the owner. It is an id, not a password, but it is public today with the rest.
- [Checked: CORRECTED] Limit to watch: the Pages limits page says 500 BUILDS a month on the free plan (was "500 deploys"), 5,000 on Pro. It does not say whether a Direct Upload counts as a build. NOT VERIFIED. Worst case if it does: main took 214 pushes in the last 30 days (VERIFIED, `git log --first-parent`), times two projects is 428, still under 500 but close. If it gets tight: one project and a two-line hostname check in the root page.
- `publish-locus.yml` and GitHub Pages keep running untouched until step 7. That is the rollback.

### Step 3. Test on the Cloudflare address first (Claude)
Run the job by hand. The live sites are not involved.

Two limits on the test address: Google sign-in refuses until the `pages.dev` address is added to the sign-in client's allowed origins (owner click, Google Cloud console > Credentials > the client ending `...dgpl8a` > Authorized JavaScript origins), and the Ledger will not know which books it is (section 5).

Checklist. Run on the test address, then again on the real address after the switch:

1. `/profit/r.html?t=<a real report token>` opens the report and the address bar still has `?t=`. THE gate.
2. `/profit/s.html?t=`, `/profit/share.html?s=`, `/profit/review.html?t=` each open their page.
3. `/yourads/?t=<token>` (get one with `locus_get /api/your-ads-link?act=<brand>`).
4. `/angles/dartee/` (status 200), `/angles/dartee` (jumps to the slash), `/angles/yak-sports` or any slug with no folder (creator page shows, status 404), `/angles/?b=dartee`.
5. `/onboard/?t=`, `/onboard/sign.html?t=`, `/onboard/voice.html?t=`, `/onboard/connect.html?c=`.
6. `/profit/` loads with no red lines in the console. `/profit` jumps to `/profit/`. `/profit/?open=adupdates&act=<brand>` and `/profit/?open=dash&id=` keep their query (what Slack buttons use).
7. `/` on the locus site jumps to `/profit/` and keeps `?open=...`. `/` on the tools site shows the tools page.
8. `/hq/?next=/profit/` Google sign-in.
9. `/oauth/google/?code=test` forwards to the worker callback with `?code=test` intact.
10. `/privacy/`, `/privacy/meta/`, `/privacy/meta/delete.html`, `/legal/`, `/ledger/`, `/ledger/privacy/`, `/ledger/security/`, `/supply/`, `/roas-calculator/`, `/pulse/`, `/2026-q4-playbook/`.
11. `/brand/mobius-logo-email.png`, `/favicon.png`, `/logo/cashew/icons/icon-512.png`, `/logo/locus/icons/icon-192.png`, `/profit/manifest.webmanifest`, `/profit/sw.js`, `/tiktokQpOwCauPh3fK5hvRIsbCl3ni8M1JVEY7.txt`.
12. Must be 404: `/docs/angles-dartee.md`, `/profit/worker/src/worker.js`, `/profit/CLAUDE.md`, `/account-health/worker/wrangler.toml`, `/ledger/worker/wrangler.toml`, `/DNS-BEFORE-MOVE.md`, `/profit/shopify.app.toml`, `/profit/Index.html`.
13. `curl -I` shows the `_headers` lines and `cache-control: public, max-age=0, must-revalidate`.
14. After the real switch only: press an "Open in Locus" button in Slack; open the installed phone app, then again in airplane mode; open a client email and see the logo; open the Ledger; in Shopify admin open the Mobius Digital app; send and receive one email.

### Step 4. Add the two custom domains in Cloudflare (owner click, or Claude with the key)
Workers & Pages > `mobius-tools-site` > Custom domains > Set up a domain > `tools.go-mobius-digital.com`. Same on `mobius-locus-site` for `locus.go-mobius-digital.com`. They sit as "pending" until the DNS record changes. This must come before step 5.

### Step 5. The two DNS records (owner click)
Where: the registrar is Squarespace and the nameservers are the old Google Domains set, so look first in Squarespace > Domains > go-mobius-digital.com > DNS settings. NOT VERIFIED which screen holds the editor.

| Record | Type | Today | Change to |
|---|---|---|---|
| `tools` | CNAME | `mobius-digital.github.io` | `mobius-tools-site.pages.dev` |
| `locus` | CNAME | `mobius-digital.github.io` | `mobius-locus-site.pages.dev` |

Do not touch: the 5 MX rows, the root TXT rows (SPF, clickfunnels), `_dmarc`, `google._domainkey`, the root A records, `www`. Nameservers stay.

How to do it safely:
- The day before: lower the TTL on just these two records from 4 hours to 5 minutes. Then a rollback takes 5 minutes, not 4 hours.
- Switch `tools` first (fewer people on it), run the checklist, then `locus`.
- Expect a short gap: Cloudflare can only issue the HTTPS certificate once the record points at it. NOT VERIFIED how long. Do it at a quiet hour. Optional rehearsal: add a throwaway record `next` pointing at the tools project, time it, delete it.

### Step 6. Rollback, one step
Change the record back to `mobius-digital.github.io`. GitHub Pages is still publishing because nothing was turned off. For a bad upload (not a bad move): Cloudflare > the project > Deployments > "Rollback to this deployment".

### Step 7. One week later: private, and delete the mirror
Only after a clean week on Cloudflare, in this order:
1. PR: delete `.github/workflows/publish-locus.yml` and the root `CNAME` file (Claude). Remove the `LOCUS_DEPLOY_KEY` secret.
2. `mobius-digital/mobius-tools` > Settings > Pages > Unpublish, then Settings > General > Change visibility > Private (owner click).
3. `mobius-digital/locus` > Settings > Delete this repository (owner click). It is only a copy.
4. From here the GitHub rollback is gone; the Cloudflare deployment rollback remains.

What private does not undo: the code and notes were public for months. 0 forks on both repos today, but copies in search caches or the Internet Archive cannot be recalled. No `.env` or `.dev.vars` file is tracked today (VERIFIED, `git ls-files`); NOT VERIFIED whether a key was ever committed in the past.

## 7. Who clicks what

Needs the owner:
- Yes to the plan and the dates.
- Cloudflare: nothing if the existing key covers Pages; otherwise edit the key to add "Cloudflare Pages: Edit".
- DNS: the TTL change and the two CNAME edits.
- Google Cloud console: add the two `pages.dev` test addresses to the sign-in client (optional, only to test sign-in before the switch).
- GitHub: make `mobius-tools` private, delete `locus`.

Claude can do, once told to go: create the two Pages projects, write the deploy job as a PR, add the `CLOUDFLARE_ACCOUNT_ID` secret, run the job, run the checklist before and after the switch, add the two custom domains, watch the first week, write the cleanup PR.

## 8. Still not checked

- Whether Pages keeps `?t=` on `r.html` itself (seen kept on `index.html` on three live Pages sites). Test 1.
- Whether Pages paths are case sensitive.
- How long the certificate takes after the CNAME change.
- Whether the existing Cloudflare key can use Pages, and whether direct uploads count toward 500 builds a month.
- Which screen edits the DNS records.
- The exact YouTube redirect address registered with Google.
- Whether a key was ever committed in the repo's history.
- Whether anyone outside holds a direct link into `motion/` or `docs/` on the live sites. Those links die on purpose.
- The Content-Security-Policy list is an untested draft; that is why it ships as Report-Only.
