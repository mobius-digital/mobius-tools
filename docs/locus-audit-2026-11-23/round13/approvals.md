DRAFT written by an AI assistant on 2026-11-25. Not legal advice and not reviewed by a lawyer. Have a lawyer read it before anyone relies on it.

# Platform approvals: the waiting games, step by step

## The answer in six lines

1. Six platforms must approve [PRODUCT] before a stranger can connect their accounts: Meta, Google (two separate reviews), TikTok, Amazon, Shopify, Slack.
2. Nothing here costs money to apply for, with one exception: Google's yearly security assessment, which only applies if the product keeps full Drive or Gmail reading scopes. Drop those and it is free.
3. Every review needs three things first: the legal company, a public privacy policy, and a working "Connect" button for that platform. The Connect buttons for Meta, Google Ads and Slack do not exist yet. Today those run on the seller's own keys.
4. So the order is: owner's identity steps now (Meta Business Verification, Google Ads access), then build the Connect flows, then record the videos and submit.
5. Every answer, scope reason and video script that can be written today is written in full below.
6. Nothing was submitted anywhere. No form was opened.

## How to read a step

- **FREE** = no cost, and can be done by anyone on the team or by Claude with no login to the owner's accounts.
- **NEEDS PURCHASE** = costs money.
- **NEEDS THE OWNER** = needs Cole's identity, a company document, or a click inside an account only he holds.
- VERIFIED = read in the code or the owner's notes on 2026-11-25. UNVERIFIED = from general knowledge of the platform's rules. Platform rules change. Read the platform's own page before acting.
- AH = `account-health/worker/src`. PW = `profit/worker/src`. FE = `profit/`.

## Things every review asks for (do once)

1. **Legal company name and address.** NEEDS THE OWNER. [COMPANY] is undecided. Meta and Google verify the company that owns the app. If the product moves to a new company later, verification is done again.
2. **A product domain with a real home page.** NEEDS PURCHASE (a domain, about $10 to $50 a year). Today the app lives on a subdomain of the agency's site and on `workers.dev` addresses. Google will not approve a `workers.dev` callback (VERIFIED, owner's note on the YouTube review).
3. **Privacy policy at a public address on that domain.** FREE once the lawyer has read `legal/privacy.md`.
4. **Terms at a public address.** FREE, same.
5. **A data deletion page.** FREE. One exists for Meta today (`privacy/meta/delete.html`). Text for the product is prepared below.
6. **A support email and a security email.** FREE on the product domain.
7. **A reviewer login to a demo account with made up data.** FREE. A read only demo login exists for the Shopify reviewer (PW/worker.js, round 12 notes). It needs to become a full demo account.
8. **An app icon** 1024 by 1024 with a transparent background. FREE. Meta refuses white backgrounds (VERIFIED, owner's note).

### Prepared text: data deletion page

> **How to delete your data from [PRODUCT]**
>
> You can ask us to delete your data at any time.
>
> 1. If you have a login: open Settings, then Connections, and disconnect the platform. We stop reading from it at once and delete the access token.
> 2. To delete everything we hold for a brand or an account: email [PRIVACY EMAIL] from the account owner's address with the brand name. We confirm within 2 business days and finish within 30 days.
> 3. If you removed our app from your Facebook, Google, TikTok, Shopify or Slack settings: we stop reading from it at once. Email us if you also want the data already loaded to be deleted.
>
> We delete: the access token, the ad, store and analytics data we loaded, files you uploaded, and notes and drafts made in the app. We keep invoices and signed agreements for as long as tax and contract law require.
>
> Questions: [PRIVACY EMAIL].

Note: step 2 promises 30 days. There is no delete job today. See `legal/README.md`, "Not true yet", item 2.

---

# 1. Meta

## Where it stands

- App "Mobius Tools" is in Live mode since 2026-10-16. No App Review and no Business Verification was asked for at the time (VERIFIED, owner's note `meta-app-live`).
- Privacy policy and deletion addresses are set on the app (VERIFIED, same note).
- Every call uses one system user token made inside the agency's own Business (`META_TOKEN`, AH/integrations.js:83). Clients share their ad account to the agency as a partner.
- There is no Facebook Login in the code (grep for `dialog/oauth`: zero hits). VERIFIED.

This works for an agency on its own clients with Standard Access. It does not work for an outside customer. An outside customer must log in with Facebook and grant the app access to its own assets. That needs Advanced Access for each permission, which needs App Review, which needs Business Verification.

## Permissions the code uses

VERIFIED by reading the code. One line each: permission, what uses it, where.

1. `ads_read`. Reads ad accounts, campaigns, ads, insights and change history. AH/worker.js:53, 4415, 10000.
2. `ads_management`. Pause and resume, budgets, creating ads, copies, uploading images and videos. AH/metawrite.js:129 to 153; AH/asana-brand.js:944 to 949.
3. `business_management`. Listing the Business's ad accounts and assets, assigning assets to people. AH/worker.js:458 to 463, 10000; AH/metaaccess.js.
4. `pages_show_list`. Listing Pages. AH/worker.js:4428 to 4429.
5. `pages_read_engagement`. Reading Page posts so an ad's real video can be shown. AH/worker.js:4110, 4379, 4428.
6. `pages_manage_metadata`. Assigning a client's Page to the team. The token does NOT have it today and the code falls back to "do it by hand". AH/metaaccess.js:134 to 137; AH/allwrite.js:32.
7. `catalog_management`. On the "wanted" list in the access check. AH/allwrite.js:32. I found no feature that needs it beyond assigning catalogs.
8. `pages_manage_posts`. Posting to a Page from the social calendar. AH/socialpost.js:119, 127.
9. `instagram_content_publish`. Posting to Instagram. AH/socialpost.js:119, 128.
10. `public_profile`. Comes with every token. AH/worker.js:4416.

Probably also needed, UNVERIFIED: `instagram_basic` and `instagram_manage_insights`. The code reads other Instagram accounts through `business_discovery` (AH/social.js:196 to 200). Meta's docs list those two for that call. Check which the token really has: open the app's access check in Locus (the `me/permissions` probe, AH/allwrite.js:26).

**Ask for fewer.** Extra permissions are the usual reason for rejection (UNVERIFIED, common experience). For the first submission ask only for 1, 2, 3, 4, 5. Leave 6 and 7 out: assign Pages by hand and drop the catalog line. Add 8 and 9 in a second submission when social posting is part of the sold product.

## Checklist

### A. Business Verification

1. Decide which company owns the app (question 1 in `legal/README.md`). NEEDS THE OWNER.
2. In Meta Business settings, open Security Center, then Start verification. NEEDS THE OWNER (only a Business admin sees the button).
3. Enter the legal name, address, phone and website exactly as they appear on the company's formation document. NEEDS THE OWNER.
4. Upload one document for the legal name (articles of organisation, EIN letter or business licence) and, if asked, one for address or phone (utility bill, bank statement). NEEDS THE OWNER.
5. Confirm by a code sent to the business email, phone or by domain verification. NEEDS THE OWNER for the code. Domain verification (a DNS TXT record or a file on the site) is FREE and the team can prepare it.
6. Wait. UNVERIFIED: a few days to two weeks.

Can be prepared today without the owner: a one page sheet with the exact legal name, address, phone, website and EIN as on the documents, so the form and the documents match letter for letter. Mismatch is the usual failure (UNVERIFIED).

### B. App settings

7. App in Live mode. DONE (VERIFIED, owner's note).
8. Basic settings: icon, category, privacy policy address, terms address, data deletion address, contact email. FREE, but only an app admin can save. NEEDS THE OWNER for the click. Change the addresses to the product domain once it exists.
9. Add the product "Facebook Login for Business" and create a configuration that lists the permissions. NEEDS THE OWNER for the click. FREE.
10. Set the valid OAuth redirect address to the product's callback. NEEDS THE OWNER for the click. The callback route must be built first (it does not exist).

### C. Build before review

11. Build "Connect Meta": Facebook Login for Business, the callback, per customer token storage, a picker for which ad accounts to use, and a Disconnect button. FREE (our time). Size L per round 12.
12. Build the reviewer demo account. FREE.

### D. App Review submission

One submission, several permissions. For each permission Meta asks for: a written description of how the app uses it, step by step instructions for the reviewer, and a screen recording.

13. Fill the "how to test" instructions. FREE to write (prepared below). NEEDS THE OWNER to paste and submit.
14. Record one screencast per permission. FREE. Scripts below. They can only be recorded after step 11.
15. Complete the data handling questions. NEEDS THE OWNER (they are statements on behalf of the company). Answers prepared below.
16. Submit. NEEDS THE OWNER.
17. Wait. UNVERIFIED: days to several weeks, often with one or two rounds.

### E. Tech Provider (access verification)

18. In the app dashboard, complete Access Verification as a Tech Provider. This applies because the app will access data of businesses other than the one that owns it. NEEDS THE OWNER. FREE.
19. It asks what the business does and how it serves other businesses. Answer prepared below.

### F. Data Use Checkup

20. Once a year Meta asks an app admin to certify, permission by permission, that the app still uses each one as approved. NEEDS THE OWNER. FREE.
21. Put the due date on the calendar the day approval arrives. Missing it switches the app's access off (UNVERIFIED on the exact consequence).
22. Remove any permission no longer used before certifying.

## Prepared texts for Meta

### App description (for the review form)

> [PRODUCT] is a marketing analytics and operations app for ecommerce brands and the agencies that work for them. A brand or agency connects its own Meta ad accounts. [PRODUCT] shows spend and results next to the store's real sales, flags ads that are over or under the brand's cost goal, and lets a signed in team member pause an ad, change a budget, or launch a new ad from an approved creative. Every change is proposed on screen first and is applied only when a person presses the button. Every change is written to a change log with the person's name and can be undone.

### Per permission: how we use it

**ads_read**

> We read the ad accounts the user selected: campaigns, ad sets, ads, creative, daily insights and the account's activity history. We show these in the Ads pages and reports for that business only. We use the data to calculate cost per sale against the goal the business set. Data from one business is never shown to another.

**ads_management**

> When a signed in team member presses a button in [PRODUCT], we make that one change in the ad account: pause or resume a campaign, ad set or ad; change a daily budget; duplicate an ad; upload an image or video; create an ad from a creative the team approved. The screen shows the before and after first. We do not make changes without a person's action. Each change is logged with the person's name and has an Undo.

**business_management**

> After login we list the ad accounts and Pages in the Business Manager the user chose, so the user can pick which ones to connect. We also read which people are assigned to an ad account so we can tell the user when [PRODUCT] lacks the access it needs and how to fix it.

**pages_show_list**

> We list the Pages the user manages so they can choose the Page that their ads run from.

**pages_read_engagement**

> Many ads are made from an existing Page post. To show the team the real video or image for such an ad, we read that post's content and media from the connected Page. We do not read comments or messages and we do not read Pages the user did not connect.

**pages_manage_posts** and **instagram_content_publish** (second submission)

> The team plans organic posts in the [PRODUCT] social calendar. When a team member presses "Post now", or a post they scheduled reaches its time, we publish that image or video with its caption to the Page or Instagram professional account they connected. Nothing is published that a person did not approve.

### Reviewer instructions (paste into "how to test")

> 1. Go to [APP URL]/demo and sign in with the test login below.
>    Email: [REVIEWER EMAIL]   Password or link: [REVIEWER ACCESS]
> 2. You land on Home for the demo brand. Open Settings, then Connections.
> 3. Press Connect next to Meta. The Facebook Login window opens. Log in with a test user that has an ad account, and grant the permissions.
> 4. Pick one ad account and one Page. Press Save. The Connections page now shows Meta as connected with the account name. (business_management, pages_show_list)
> 5. Open Ads, then Meta. Campaigns, ad sets and ads from the ad account load with spend and results. Open any ad to see its creative. (ads_read, pages_read_engagement)
> 6. On any active ad press Pause. A sheet shows "Active to Paused". Press Apply. The ad shows as Paused. Open Ads Manager to confirm. (ads_management)
> 7. Open the Change Log. The pause is listed with the test user's name. Press Undo. The ad is active again.
> 8. Go back to Settings, Connections, and press Disconnect next to Meta. The connection is removed.

### Screencast scripts

Rules for every recording (UNVERIFIED but standard): English interface, no cuts inside the login and consent step, show the full Facebook consent screen with each permission visible, show the app's address in the browser bar, 1080p, no music, add a caption for each step, under 3 minutes each.

**Video 1: ads_read**

1. Caption "Logged out". Show the sign in page of [PRODUCT].
2. Sign in as the demo user.
3. Settings, Connections. Caption "Connecting Meta".
4. Press Connect. Show the Facebook Login window. Slowly show the permission list. Press Continue.
5. Pick the ad account. Save.
6. Open Ads, Meta. Caption "ads_read: campaigns, ads and insights from the connected account".
7. Open one campaign, one ad set, one ad. Hover the spend and results.
8. Open the brand's Change history view. Caption "ads_read: account activity".

**Video 2: ads_management**

1. Start on the Ads, Meta page, already connected.
2. Caption "A person asks for a change". Press Pause on an active ad.
3. Hold on the confirm sheet for three seconds. Caption "The app shows before and after. Nothing has changed yet."
4. Press Apply.
5. Switch tab to Ads Manager. Refresh. Show the ad paused.
6. Back to [PRODUCT]. Change a daily budget from $20 to $25 the same way. Show it in Ads Manager.
7. Open the Change Log. Show both lines with the user's name. Press Undo on the budget. Show Ads Manager at $20 again.

**Video 3: business_management and pages_show_list**

1. Start logged in, not connected.
2. Connect. Show the consent screen.
3. Caption "business_management: listing this Business's ad accounts". Show the picker with ad accounts.
4. Caption "pages_show_list: listing Pages". Show the Page picker.
5. Save. Show Connections with the chosen names.
6. Open the access check. Caption "business_management: telling the user what access is missing".

**Video 4: pages_read_engagement**

1. Start on Ads, Meta, connected.
2. Open an ad that was made from a Page post.
3. Caption "pages_read_engagement: showing the Page post this ad uses". Play the video in the ad card.
4. Show that an ad from a Page that is not connected shows a placeholder and a "Connect this Page" line.

### Data handling questions (typical wording, UNVERIFIED on the exact form)

- Do you have data processors or service providers with access to Platform Data? **Yes.** List: Cloudflare (hosting), Anthropic (AI text). Add OpenAI and Google only if Meta data is sent to them. See `legal/subprocessors.md`.
- Who is responsible for all Platform Data? **[COMPANY], United States.**
- Have you given personal data to public authorities for national security requests in the past 12 months? **No.** NEEDS THE OWNER to confirm.
- Policies for such requests? Tick: we review legality, we challenge unlawful requests, we give the minimum, we keep a record. NEEDS THE OWNER to confirm these are true, and they need to be written down first.

Important: Meta's Platform Terms limit what may be done with ad data, including sending it to AI providers and using one advertiser's data for another. The assistant sends ad data to Anthropic. A lawyer should read that against the terms (question 9 in `legal/README.md`).

### Tech Provider answer

> [COMPANY] makes [PRODUCT], a software service for ecommerce brands and marketing agencies. Our customers connect their own Meta ad accounts and Pages. We access their data only to show reports to them and to make the changes their team members ask for in our app. We do not own or run the ad accounts. We are a technology provider to those businesses.

---

# 2. Google: OAuth consent screen verification

## Where it stands

- One Google Cloud project serves sign in and YouTube (VERIFIED, owner's note `google-oauth-verification`).
- The consent screen was published and submitted for verification on 2026-10-22 with `youtube.upload` and `youtube.readonly`. Google sent the demo video back on 2026-10-24. A new video and a reply were sent that day. Outcome since then: NOT known to me.
- Every other Google feature does not use the consent screen at all. It uses a service account with domain wide delegation that acts as the owner inside the agency's own Workspace (VERIFIED, AH/google.js:1 to 30, AH/blocks.js:14, AH/mail.js:39).

That last point is why nothing else has needed review. It is also why none of it works for an outside customer. A customer must grant access through the consent screen, and then each scope is reviewed.

## Scopes the code asks for

VERIFIED by grep of `googleapis.com/auth/` over AH, PW, FE, onboard, oauth and ledger. The class (sensitive or restricted) is from memory of Google's list and is UNVERIFIED. Check each on Google's scope pages.

Product code:

1. Sign in: Google Identity Services ID token (name, email, picture). FE/index.html:3101. Not sensitive.
2. `adwords`. Google Ads read and write. AH/google.js:30. **Sensitive.**
3. `analytics.readonly`. GA4. AH/google.js:28, AH/integrations.js:71. **Sensitive.**
4. `webmasters.readonly`. Search Console. AH/google.js:29, AH/integrations.js:73. **Sensitive.**
5. `calendar.events`. Team calendar blocks. AH/blocks.js:20. **Sensitive.**
6. `youtube.upload`. AH/socialpost.js:176. **Sensitive.**
7. `youtube.readonly`. AH/socialpost.js:176. **Sensitive.**
8. `gmail.send`. Email as the owner. AH/mail.js:39, AH/contract.js:193, AH/newclient.js:418. **Sensitive** (round 12 marks this one VERIFIED against Google's FAQ).
9. `drive` (full). AH/metawrite.js:41, AH/newclient.js:222 to 223, AH/contract.js:284, AH/allwrite.js:18. **Restricted.**
10. `drive.readonly`. AH/metawrite.js:40, AH/assets.js:24, AH/asana-brand.js:162. **Restricted.**
11. A Cloud management scope used once to switch APIs on in the seller's own project. AH/google.js:239 to 240. Service account only. It must never appear on a customer consent screen.

Not product code, but possibly on the same Cloud project:

12. `gmail.readonly`. ledger/worker/src/gmail.js:15. **Restricted.**
13. `drive.readonly`. ledger/worker/src/drive.js:15. **Restricted.**

The Ledger is the owner's private bookkeeping tool and is not part of [PRODUCT]. If it shares the product's Cloud project, its restricted scopes sit on the product's consent screen. UNVERIFIED which project the Ledger uses.

## How to drop the restricted ones

Restricted scopes that store data on a server need a yearly security assessment by a paid lab (CASA). Round 12 gives about $500 to $4,500 and 2 to 6 weeks, UNVERIFIED. Design it out:

1. **Drive.** Replace `drive` and `drive.readonly` with `drive.file` plus the Google Picker. `drive.file` only reaches files the user picks or the app creates. It is not sensitive or restricted (UNVERIFIED, from memory). Cost: the app can no longer browse a whole Drive. The user picks the folder once. Places to change: the six files in items 9 and 10. Note: round 12 says do not touch `metawrite.js` before Dec 1.
2. **Gmail.** Stop sending product email with `gmail.send`. Use a mail service on the product domain (round 12 `unthought.md` B8). This removes item 8 from the consent screen. If "send from my own Gmail" stays as a feature for agencies, it stays a sensitive scope with its own video.
3. **Ledger.** Move the Ledger to its own Cloud project so `gmail.readonly` never touches the product.
4. **Split sign in from data.** Use one OAuth client with no scopes for sign in, and a second for data connections. A stuck review then never blocks log in. FREE.

After that the consent screen carries only sensitive scopes: `adwords`, `analytics.readonly`, `webmasters.readonly`, `youtube.upload`, `youtube.readonly`, and `calendar.events` if kept. No paid assessment.

## Checklist

1. Finish the YouTube review that is open. Check the email thread for Google's answer. NEEDS THE OWNER (it is in his mailbox).
2. Decide the company and domain. NEEDS THE OWNER. NEEDS PURCHASE for the domain.
3. Verify the product domain in Search Console (a DNS TXT record). FREE for the team if they have DNS access, else NEEDS THE OWNER.
4. Consent screen branding: app name, logo, support email, home page, privacy policy and terms addresses, all on the verified domain. The home page must describe the app and link to the privacy policy. NEEDS THE OWNER for the save in Cloud console. Text is FREE to prepare.
5. Remove unused scopes and unused redirect addresses from the client. The owner's note says two `workers.dev` domains are still listed. NEEDS THE OWNER for the click.
6. Make the scope changes in the section above. FREE (our time).
7. Build "Connect Google" for a customer: OAuth with offline access, per customer refresh token storage, pick the Ads account, GA4 property and Search Console site. FREE (our time). It does not exist yet.
8. Write a scope reason for each scope. FREE. Prepared below.
9. Record the demo video. FREE. Script below. Upload to YouTube as Unlisted. NEEDS THE OWNER if it goes on his channel. Any channel works.
10. Submit in the Verification Center. NEEDS THE OWNER.
11. Answer Google's emails quickly. They come to the project owner's address. NEEDS THE OWNER.
12. Wait. UNVERIFIED: 2 to 6 weeks for sensitive scopes.
13. If any restricted scope remains: book a CASA assessor. NEEDS PURCHASE. Repeats every 12 months.

## The demo video requirement

What Google asked for last time (VERIFIED, owner's note, 2026-10-24): the consent screen with every scope fully expanded, the feature working from inside the app, the result visible in the Google product, the read only data in use, a reviewer test login and step by step instructions.

General rules (UNVERIFIED): the video must show the OAuth client id in the browser address bar during consent, the app name on the consent screen must match the submission, English, and every requested scope must be shown being used. One video can cover all scopes.

### Prepared text: demo video script (all sensitive scopes, one take)

1. Caption "[PRODUCT], signed out". Show the home page and its address.
2. Press Sign in with Google. Sign in as the demo user. Caption "Sign in uses name, email and profile picture only".
3. Open Settings, Connections. Caption "Connecting Google data".
4. Press Connect Google. On the account chooser pick the demo Google account by name.
5. On the consent screen, click each scope's arrow so its full text shows. Hold three seconds on each. Caption each one: "Google Ads", "Analytics, read only", "Search Console, read only".
6. Click into the address bar and scroll so `client_id=` is visible. Hold three seconds.
7. Press Allow. Back in [PRODUCT], pick one Ads account, one GA4 property, one Search Console site. Save.
8. Caption "adwords: reading campaigns". Open Ads, Google. Show campaigns, spend and conversions.
9. Caption "adwords: a person pauses a campaign". Press Pause, show the confirm sheet, press Apply. Switch to the Google Ads tab, refresh, show the campaign paused. Undo.
10. Caption "analytics.readonly". Open Store, Website. Show sessions and top pages. Switch to GA4 and show the same number.
11. Caption "webmasters.readonly". Open the Search section. Show top queries. Switch to Search Console and show the same query.
12. Caption "Connecting YouTube". Connect YouTube. Expand both scopes on the consent screen.
13. Caption "youtube.upload". In the social calendar open a prepared video post and press Post now. Switch to YouTube Studio and show the video there.
14. Caption "youtube.readonly". Back in [PRODUCT], show the video's view count in the social page.
15. Caption "Disconnect". Settings, Connections, Disconnect Google. Show it gone.

### Prepared text: scope reasons

**adwords**

> [PRODUCT] shows an ecommerce brand's Google Ads campaigns, spend and conversions next to its store sales, and lets a signed in team member pause or resume a campaign or change a budget from the app. The Google Ads API offers only this one scope for both reading and changing campaigns. Changes are made only when a person presses a button, and each one is logged and can be undone.

**analytics.readonly**

> [PRODUCT] reads sessions, traffic sources and top pages from the Google Analytics 4 property the user selects, and shows them on the brand's Website page beside ad spend and sales. Read only. We do not change any Analytics setting.

**webmasters.readonly**

> [PRODUCT] reads search queries, clicks and impressions from the Search Console property the user selects, to show how organic search contributes next to paid ads. Read only.

**youtube.upload**

> A brand's team plans video posts in the [PRODUCT] social calendar. When a team member presses "Post now", or a post they scheduled reaches its time, [PRODUCT] uploads that video to the YouTube channel they connected. We upload only videos the team chose.

**youtube.readonly**

> After a video is posted, [PRODUCT] reads the connected channel's name and each video's view, like and comment counts to show the team how their posts performed.

**calendar.events** (only if kept)

> When a team member asks [PRODUCT] to block time for a task, it creates that one event on their own calendar and updates or removes it when the task changes. It does not read other events.

**drive.file** (replaces full Drive)

> The user picks a folder or file with the Google Picker. [PRODUCT] reads the creative files the user picked so they can be turned into ads, and saves the reports and briefs it creates into the folder the user chose. It cannot see any other file in the user's Drive.

### Prepared text: reviewer instructions

> Test account: [REVIEWER GOOGLE ACCOUNT]. It is added as a user of the demo brand.
> 1. Open [APP URL] and press Sign in with Google.
> 2. Open Settings, Connections, and press Connect Google. Allow the scopes.
> 3. Pick the demo Ads account, GA4 property and Search Console site, and save.
> 4. Open Ads, Google to see campaigns (adwords). Pause and resume one.
> 5. Open Store, Website to see Analytics data (analytics.readonly) and search queries (webmasters.readonly).
> 6. Press Disconnect to remove access.

### Prepared text: the Limited Use line for the home page and privacy policy

> [PRODUCT]'s use and transfer to any other app of information received from Google APIs will adhere to the Google API Services User Data Policy, including the Limited Use requirements.

Already placed in `legal/privacy.md`, section 7. Google's reviewers look for this sentence (UNVERIFIED on exact wording, check Google's page).

One more point for the lawyer: Limited Use restricts sending Google user data to AI models. The assistant sends ad and analytics figures to Anthropic. Read the policy's AI wording before submitting.

---

# 3. Google Ads API: Standard access

## Where it stands

- The code calls Google Ads API v25 through the agency's manager account, with the manager id in config (VERIFIED, AH/google.js:44 to 47).
- Access level is "Explorer", 2,880 operations a day (VERIFIED in the owner's notes, `account-health/CLAUDE.md`:1240, and AH/google.js:258). UNVERIFIED against the live API Center today.
- A code comment says developer tokens were retired on 2026-09-09 and access now belongs to the Cloud project (AH/google.js:44 to 45). The error hints in the code point to Cloud console, APIs and services, Google Ads API, Overview, "complete brand verification and apply for Basic" (AH/google.js:74 to 75). I could not verify Google's current process. Read https://developers.google.com/google-ads/api/docs/access-levels first.

Levels as round 12 describes them (UNVERIFIED): Explorer or Test, then Basic at 15,000 operations a day, then Standard with no daily cap. A tool that manages campaigns for other advertisers at Standard must meet Google's Required Minimum Functionality list, or be reporting only.

## Checklist

1. Check the access level shown today. NEEDS THE OWNER (API Center in the manager account, or the Cloud console page).
2. Complete brand verification of the Cloud project (section 2 above). NEEDS THE OWNER.
3. Apply for Basic access. NEEDS THE OWNER to submit. FREE. Form answers and the design document are prepared below.
4. Wait. UNVERIFIED: a few business days.
5. Build per customer OAuth: the customer signs in with Google, the app lists the accounts they can reach, and `login-customer-id` comes from the customer, not from config. FREE (our time). Does not exist yet.
6. Decide: reporting only, or reporting plus pause and budget. If it changes campaigns, read the Required Minimum Functionality list and note which items the app lacks. FREE.
7. Apply for Standard access with the design document. NEEDS THE OWNER to submit. FREE.
8. Answer Google's follow up questions. They may ask for a demo login or screenshots. NEEDS THE OWNER (email).
9. Accept the Google Ads API Terms and keep the API contact email current. NEEDS THE OWNER.

## Prepared text: application answers

- **Company name:** [COMPANY]
- **Company website:** [PRODUCT DOMAIN]
- **Company type:** Tool or software provider. (Today the honest answer is "Agency". It changes on the day the tool is offered to outside advertisers. Do not tick "Agency" on an application for a sold product.)
- **API contact email:** [API CONTACT EMAIL]
- **Who will use the tool:** External users: ecommerce advertisers and the agencies that manage their accounts. Also internal users at [COMPANY].
- **Do you plan to use the API for app conversion tracking or remarketing only:** No.
- **Campaign types supported:** Read: Search, Shopping, Performance Max, Demand Gen, Display, Video. Change: status and budget only.
- **Capabilities:** Reporting. Campaign management limited to pause, resume and daily budget. Account change history.
- **Business model:**

> [PRODUCT] is a paid software subscription for ecommerce brands and marketing agencies. A brand pays a flat monthly fee. An agency pays a flat monthly fee plus a fee per brand. Pricing does not depend on ad spend. We do not resell Google Ads, do not charge a markup on spend, and do not buy ads for anyone. Customers connect their own Google Ads accounts and pay Google directly.

## Prepared text: the design document

Google asks for a design document for Standard access (UNVERIFIED on the current template). This is written to be pasted into a document and exported as PDF. Fill the blanks. Add four screenshots where marked.

> **[PRODUCT]: Google Ads API tool design**
>
> **1. Company**
> [COMPANY], [ADDRESS]. Website [PRODUCT DOMAIN]. Contact [API CONTACT EMAIL].
>
> **2. What the tool is**
> [PRODUCT] is a web app for ecommerce brands and the marketing agencies that work for them. It brings a brand's ad spend, store sales and email results into one place, so the owner can see what each channel costs and returns against the goal they set. Google Ads is one of the connected channels.
>
> **3. Who uses it**
> Staff at brands and agencies who already have access to the Google Ads accounts they connect. Each customer has its own login. A client of an agency can see only its own brand. Our own staff use the same tool for the accounts our related agency manages.
>
> **4. How access is granted**
> A user signs in to [PRODUCT], opens Settings, Connections, and presses Connect Google. They complete Google's OAuth consent with the `adwords` scope. We store the refresh token for that customer only. The user then picks which of their accounts to use. We call the API with that customer's token and, where they use a manager account, their manager id as `login-customer-id`. A user can disconnect at any time, which deletes the token.
> [SCREENSHOT 1: the Connections page. SCREENSHOT 2: the account picker.]
>
> **5. What the tool does with the API**
>
> *Reporting (read).* Once an hour per connected account we run GAQL `searchStream` queries for:
> - campaigns with type, status, budget, cost, conversions and conversion value by day
> - ad groups and ads with the same metrics
> - search terms by cost (top 50)
> - asset group metrics for Performance Max
> - change events for the last 30 days
> Results are stored per customer and shown on the Google page and in the brand's reports, next to store sales.
> [SCREENSHOT 3: the Google campaigns page.]
>
> *Management (write).* A signed in user can:
> - pause or resume a campaign
> - change a campaign's daily budget
> Each change is shown as before and after and is sent only when the user presses Apply. We send it as a `mutate` call, first with `validateOnly`, then for real. Each change is written to a change log with the user's name and time and can be undone from the app.
> [SCREENSHOT 4: the confirm sheet and the change log.]
>
> The tool does not create campaigns, ads or keywords, does not manage bids or audiences, and does not upload conversions or customer lists.
>
> **6. Services and methods used**
> `GoogleAdsService.SearchStream`, `GoogleAdsService.Search`, `CustomerService.ListAccessibleCustomers`, `CampaignService.MutateCampaigns` (status), `CampaignBudgetService.MutateCampaignBudgets` (amount). Resources read: `customer`, `campaign`, `campaign_budget`, `ad_group`, `ad_group_ad`, `asset_group`, `search_term_view`, `change_event`.
>
> **7. Volume**
> Today about [12] accounts and under 2,880 operations a day. Each account uses about [N] operations a day. We expect [100 to 500] accounts in the first year, which is [N x accounts] operations a day.
>
> **8. Rate limits and errors**
> All calls go through one helper that counts requests, backs off on `RESOURCE_EXHAUSTED` and retries with a delay. Reports are cached, so opening a page does not call the API. A failed sync shows the user a plain message and the time of the last good sync.
>
> **9. Data handling**
> Google Ads data is stored in our database on Cloudflare in the United States, kept per customer, and shown only to that customer's users. It is not shared between customers, not sold, and not used for any advertiser other than the one it belongs to. It is deleted within 30 days of a customer disconnecting or closing the account. Our privacy policy is at [PRIVACY URL].
>
> **10. Required Minimum Functionality**
> The tool is primarily a reporting tool. Its management features are limited to status and budget. [State here either "We ask to be treated as a reporting tool" or list each RMF item and whether it is met.]

Three things in that document are not true yet: per customer OAuth (4), deletion in 30 days (9), and the retry helper for Google calls (8, round 12 `backend.md` B4 says retries are missing). Build them or reword before sending. Also check the method names in section 6 against the code before sending. I listed them from the routes in the notes, not from every call.

---

# 4. TikTok

There are two separate TikTok programs and the code uses both.

## 4a. TikTok for Business: Marketing API (ads)

**Where it stands.** VERIFIED: the code reads campaigns through `business-api.tiktok.com` (AH/tiktok.js:17). The app is named "Locus by Mobius Digital" in the portal (AH/tiktokwrite.js:129). The owner's notes say it has been in TikTok's review since 2026-10-20 and the app id and secret are not set on the worker yet. Live status: NOT known to me.

Scopes the code expects: Ad Account Management (read) and Reporting (VERIFIED, AH/tiktok.js:6 to 7). `tiktokwrite.js` exists, so write scopes may be wanted later. NOT read in full.

Checklist:

1. Check the app's status in the developer portal under My apps. NEEDS THE OWNER.
2. If approved: copy the app id and secret to the worker as secrets. NEEDS THE OWNER for the copy. The team can set the id.
3. If rejected or still pending past two weeks: open a ticket from the portal. NEEDS THE OWNER.
4. For the sold product: update the app's name, description, company, redirect address and privacy policy address to [PRODUCT] and [COMPANY]. A change of company may mean a new app and a new review (UNVERIFIED). NEEDS THE OWNER.
5. Ask only for the scopes used on screen. FREE.
6. Per customer connect already works by design: each customer signs in to TikTok for Business and ticks ad accounts (AH/tiktok.js:30). Tokens are stored once for the whole agency today (`settings.tiktok_tokens`). They must become per customer. FREE (our time).

### Prepared text: Marketing API application

- **App name:** [PRODUCT]
- **Company:** [COMPANY], [PRODUCT DOMAIN]
- **Are you an agency, an advertiser or a developer of a tool for others:** A developer of a tool used by advertisers and agencies.
- **Redirect address:** [APP URL]/tiktok/callback
- **Description:**

> [PRODUCT] is a marketing analytics app for ecommerce brands and the agencies that work for them. A customer connects its own TikTok ad accounts. We read campaigns, ad groups, ads and daily performance, and show them next to the store's sales and the customer's cost goals. Data is shown only to the customer it belongs to.

- **Scope reasons:**

> Ad Account Management (read): to list the ad accounts the user authorised so they can choose which to connect, and to read account name, currency and time zone.
> Reporting: to read daily spend, impressions, clicks, conversions and conversion value by campaign, ad group and ad, which we show in the customer's reports.

## 4b. TikTok for Developers: Login Kit and Content Posting API (organic posts)

**Where it stands.** VERIFIED: AH/socialpost.js:133 asks for `user.info.basic, video.upload, video.publish, video.list`. A TikTok domain verification file sits at the repo root (`tiktokQpOwCauPh3fK5hvRIsbCl3ni8M1JVEY7.txt`). The owner's notes say posts land as drafts or private until the app passes TikTok's audit.

Checklist:

1. Check the app status at developers.tiktok.com. NEEDS THE OWNER.
2. App details: icon, name, description, category, terms and privacy addresses, verified domain. NEEDS THE OWNER for the save. FREE.
3. Products: Login Kit and Content Posting API with "Direct Post" on. NEEDS THE OWNER.
4. Record the demo video. FREE. Script below.
5. Submit for review, then apply for the Content Posting audit so posts can be public. NEEDS THE OWNER. UNVERIFIED: the audit checks that the posting screen shows the creator's name, lets them choose privacy, comments, duet and stitch, and shows the music usage consent line. If the app's posting screen lacks any of these, build them first.

### Prepared text: scope reasons

> user.info.basic: to show the name and picture of the TikTok account the user connected, so they can confirm it is the right one.
> video.upload: to send a video the team prepared to the user's TikTok drafts when they choose "Send to drafts".
> video.publish: to publish a video with its caption to the connected account when a team member presses "Post now" or a post they scheduled is due.
> video.list: to show the connected account's recent videos with their view and like counts on the team's social page.

### Prepared text: demo video script

1. Show [PRODUCT] signed in, on the social calendar.
2. Settings, Connections, Connect TikTok. Show TikTok's consent screen with all four scopes. Authorise.
3. Show the connected account's name and picture (user.info.basic).
4. Open a prepared post. Show the posting screen: account name, caption, the privacy choice, the comment, duet and stitch switches, the music consent line.
5. Press Post now (video.publish). Show the success state.
6. Open TikTok in another tab and show the video on the profile.
7. Back in [PRODUCT], show the video list with counts (video.list).
8. Send a second video to drafts (video.upload). Show it in the TikTok app's inbox if possible.
9. Disconnect.

---

# 5. Amazon Ads API

**Where it stands.** VERIFIED: there is no Amazon API call in either worker. Amazon orders and Amazon ad figures come through Triple Whale (AH/worker.js:3398 to 3404). So this is an application for something not built yet. Round 12 says file early because it is free and can take weeks (UNVERIFIED).

Checklist:

1. Decide if a direct Amazon connection is wanted in the first sold version. If Triple Whale stays the source, skip this. NEEDS THE OWNER.
2. Create or pick an Amazon developer account under the company's Amazon login. NEEDS THE OWNER.
3. Create a Login with Amazon security profile: name, description, privacy policy address, logo, allowed return addresses. NEEDS THE OWNER for the save. Text FREE.
4. Fill in the Amazon Ads API access request form as a tool provider ("partner building for others"). NEEDS THE OWNER to submit. Answers prepared below.
5. Wait for approval and the grant of the API scope to the security profile. UNVERIFIED: days to several weeks.
6. Accept the Amazon Ads API licence agreement. NEEDS THE OWNER. A lawyer should read its data use and security terms first.
7. Build the connect flow and the reports. FREE (our time).
8. Selling Partner API (orders, not ads) is a different application with its own review of how personal data is protected. Only apply if order data straight from Amazon is needed. NEEDS THE OWNER.

### Prepared text: access request answers

- **Company:** [COMPANY], [PRODUCT DOMAIN], [ADDRESS]
- **Applying as:** A software provider building a tool for advertisers and agencies.
- **Regions:** North America. [Add Europe if UK and EU customers sell on Amazon.]
- **Ad products:** Sponsored Products, Sponsored Brands, Sponsored Display. Reporting only.
- **Description of the tool:**

> [PRODUCT] is a marketing analytics app for ecommerce brands and the agencies that work for them. Many of our customers sell on both their own store and Amazon. They connect their Amazon Ads account so that Amazon ad spend and attributed sales appear beside their Meta, Google and TikTok spend and their total sales. We read campaign, ad group and keyword performance reports once or twice a day. We do not create or change campaigns.

- **How will advertisers authorise the tool:**

> Each customer signs in with Login with Amazon from our Connections page and grants access to the advertising profiles they choose. We store the refresh token for that customer only and delete it when they disconnect.

- **Data handling:**

> Amazon Ads data is stored per customer on Cloudflare in the United States and shown only to that customer's users. It is not shared between customers, not sold, and not used to build audiences. It is deleted within 30 days of disconnecting.

- **Expected number of advertisers in 12 months:** [NUMBER]

---

# 6. Shopify app review

## Where it stands

VERIFIED from `profit/CLAUDE.md` (the 2026-10-18 section and its dated notes), `profit/SUBMISSION.md`, `profit/shopify.app.toml` and the owner's note `shopify-app-review`:

- The app is the public app "Mobius Digital" (handle `mobius-profit`).
- 2026-10-18: Shopify paused review 131577. Reasons: no usable screen in the admin, session tokens, billing, test credentials.
- 2026-11-15: managed install and token exchange released. All five automated checks passed. Submitted.
- 2026-11-16: Shopify sent it back with two issues (2.1.4 "synchronize data accurately", 2.1.1 "no critical errors"). The email was not seen for 8 days.
- 2026-11-24: fixed and resubmitted with a proof page. Status "In review".
- Scopes: required `read_orders, read_customers, read_products, read_reports, read_inventory, read_returns`. Optional `write_products, write_discounts`.
- The three mandatory compliance webhooks exist and check the signature.
- Protected customer data: Level 1 requested (no name, email, phone or address).

## Open items

1. **The public privacy policy contradicts the app.** It says four read only permissions, never writes, not listed on the App Store, and no individual customer records. All four are out of date (round 12 `unthought.md` A6). A reviewer compares the policy with the scopes. Replace the Shopify section with the paragraph in `legal/privacy.md`, section 7. FREE. This is the most urgent item in this file.
2. **Watch the mailbox.** The last rejection sat unread for 8 days. Add a mail filter that forwards anything from Shopify's app review address to the team channel. NEEDS THE OWNER (his mailbox).
3. **IP allowlist.** `profit/CLAUDE.md` says it is required for every public app since 2026-11-20 and is the owner's click in the Dev Dashboard. The owner's note says it is still disabled, and that the workers call out from a different network number (AS132892) than the one in the instructions (AS13335). Settle which is right, run Shopify's test, then enforce. NEEDS THE OWNER. UNVERIFIED which number is correct.
4. **Protected customer data, question 4** ("do you have privacy and data protection agreements with your merchants?"). `SUBMISSION.md` leaves this for the owner. Once the terms and DPA in `legal/` are published and accepted at install, the answer is Yes. Until then it depends on the agency's client contracts. NEEDS THE OWNER.
5. **Billing.** No Shopify billing code exists. Shopify does not allow App Store apps to charge merchants outside Shopify's billing (round 12, UNVERIFIED for an agency tool). Today the app is free, which is fine. Before [PRODUCT] charges a merchant who installed from the App Store, ask Partner Support in writing. Question prepared below. FREE to ask. NEEDS THE OWNER to send from the Partner account.
6. **Agency wording.** Requirement 1.1.14: the embedded screen must not read like an agency's lead form. Fixed 2026-11-24, with a test that fails if it returns. But the prepared "reason for accessing customer data" in `SUBMISSION.md` still opens "Mobius Digital is a marketing agency". Replace it with the text below before the next edit of that form. FREE.
7. **"Read all orders"** (orders older than 60 days) is a separate request in the Dev Dashboard. Not asked for yet. NEEDS THE OWNER if wanted. Reason prepared below.
8. **Listing.** Name, tagline, description, screenshots, support email, privacy policy address, pricing. The name on the listing is the agency's. Decide whether the listing becomes [PRODUCT]. A rename is pushed by the next `shopify app deploy` (`shopify.app.toml` comment). NEEDS THE OWNER.
9. **Emergency contact phone.** `SUBMISSION.md` section 2. NEEDS THE OWNER.
10. **Deploy rule.** Never deploy from a branch whose TOML has `use_legacy_install_flow = true`. After any worker deploy run the probe in `profit/CLAUDE.md` and expect 302. FREE.

## Checklist if Shopify comes back again

1. Read the email the same day. NEEDS THE OWNER or the mail filter.
2. Reproduce on the dev store, not on the reviewer's store. FREE.
3. Fix, merge the pull request, deploy, run the probe. FREE.
4. Make a proof page with a screenshot per issue and link it under "Proof of resolution". FREE.
5. Press "Submit fixes". NEEDS THE OWNER.

## Prepared texts for Shopify

### Reason for accessing protected customer data (replaces the agency wording)

> This app gives a merchant a report on how their store is doing: sales, orders, average order value, best selling products, returns, and how many customers are new versus returning each month.
>
> We read orders to total sales by day and by product. We read customers only through ShopifyQL, as counts grouped by the month of first order. We do not read or store customer names, email addresses, phone numbers or addresses. Each order is stored with its order id, a customer id number, date, total and products so that repeat purchases can be counted.
>
> The data is used only for that merchant's own reports. It is not combined with other merchants' data, not sold, and not used for advertising.

### Reason for "Read all orders"

> Merchants use the app to compare this season with last season and to see how many of last year's first time buyers came back. Both need orders older than 60 days. Without this access the new versus returning report and the year over year sales line are empty for every period before the last two months.

### Question for Partner Support about billing

> We have a public app, "[APP NAME]" (app id [ID]), in review. It gives a merchant store reports inside the Shopify admin.
>
> The same company sells a separate web product, [PRODUCT], to marketing agencies and brands on a monthly subscription billed outside Shopify. The Shopify app is one of several data connections in that product, alongside Meta, Google and Klaviyo. Many customers will be agencies who do not own the store.
>
> Two questions:
> 1. If the Shopify app itself is free and has no paid features, may it be listed on the App Store while [PRODUCT] is billed to the agency or brand outside Shopify?
> 2. If a merchant finds us through the App Store listing and then buys a [PRODUCT] subscription, must that subscription go through the Billing API or Managed Pricing?
>
> We want to set this up correctly before we charge anyone.

### Listing text

- **Tagline (62 characters max, UNVERIFIED limit):** Sales, products and repeat customers in one plain report
- **Description:**

> See how your store is really doing without building a report.
>
> - Sales by day, with returns taken out
> - Best sellers and what is low on stock
> - New versus returning customers by month
> - Optional: change a product's status or price, or make a discount code, from the same screen. Off until you allow it.
>
> The app reads your store. It does not contact your customers and does not read their names, emails or addresses.

- **Testing instructions for the reviewer:**

> 1. Install the app. It opens inside the admin with no extra sign in.
> 2. The first screen shows Sales by day, Best sellers and Products. On a new store with no orders the panels say so in one line. Create one test order and press Refresh to see them fill.
> 3. The "Optional access" card asks for product and discount updates. Press Allow to grant it. The app works without it.
> 4. Uninstall and install again. The same screen loads.
> No separate login is needed.

---

# 7. Slack app distribution

## Where it stands

VERIFIED from the code and round 12 (`unthought.md` C9, `security.md` finding 7):

- One Slack app, installed in the agency's own workspace. One bot token, one signing secret.
- The owner's personal user token is also used: for search and for posting in client channels under his name (AH/mcp.js:174).
- There is no Slack OAuth install route in the code (grep for `oauth.v2.access`: zero hits).
- Channel and user ids are typed into 15 files.
- The app indexes messages into a table (`slack_msg`, 11,053 rows today).

So the app cannot be installed by another workspace today.

## Scopes the code relies on

From the Slack methods called in AH (VERIFIED by grep) and the scope names in the notes. The exact list on the live app is NOT read. Compare with the app's OAuth page.

Bot token:

- `chat:write` (post, update, delete, schedule), `chat:write.public`, `chat:write.customize`
- `channels:history`, `groups:history`, `im:history`, `mpim:history` (read messages and threads)
- `channels:read`, `groups:read`, `im:read`, `mpim:read` (list and look up conversations)
- `channels:join`, `channels:manage`, `groups:write`, `im:write`, `mpim:write` (create, invite, open, archive, set purpose)
- `users:read`, `users:read.email` (names, and matching a person by email)
- `files:read`, `files:write` (uploads and deletes)
- `reactions:read`, `reactions:write`
- `pins:read`, `pins:write`
- `canvases:write`
- `usergroups:read`, `usergroups:write`
- `team:read`

User token (the owner's):

- `search:read` (`search.messages`, one call site). This scope exists for user tokens only.
- Posting as the user in client and shared channels.

**Ask for fewer.** A sold app should drop: the user token completely, `search:read`, `channels:manage`, `groups:write`, `usergroups:*`, `canvases:write`, `chat:write.customize`, and `conversations.inviteShared` use, unless a feature on screen needs them. Reviewers and customer admins both read the scope list.

## Checklist: make it installable (no Marketplace listing)

1. Decide what the sold Slack app does. Smallest useful set: post reports and alerts to a channel the customer picks, and answer when mentioned. FREE to decide. NEEDS THE OWNER to agree.
2. Create a new Slack app for [PRODUCT] under the company's workspace. Do not reuse the agency's app, so a mistake cannot break the agency's own setup. NEEDS THE OWNER (or any workspace admin). FREE.
3. Build the OAuth install: an "Add to Slack" button, a redirect route that calls `oauth.v2.access`, storage of each workspace's bot token against the customer, and handling of `app_uninstalled` and `tokens_revoked` events. FREE (our time). Size L per round 12.
4. Remove every typed channel and user id. Each customer picks channels in settings. FREE (our time).
5. Remove the user token from the product. FREE (our time).
6. Verify requests with the new app's signing secret (the check exists already for the current app, AH/worker.js near 6511). FREE.
7. On the app's "Manage Distribution" page tick the checklist (OAuth redirect address set, HTTPS, no hard coded information, signing secret used) and press Activate Public Distribution. NEEDS THE OWNER for the click. FREE.
8. Test by installing into a second, empty workspace. FREE (a free Slack workspace).

That is enough for customers to install by link. No review by Slack is needed for this (UNVERIFIED, check Slack's distribution page).

## Checklist: Marketplace listing (optional, later)

9. Needs at least 5 active installs (round 12 says so, UNVERIFIED at 5 or 10), a privacy policy address, a support address that answers within 2 business days, a landing page with an install button, and working uninstall.
10. Fill the listing: short and long description, a reason for every scope, screenshots, a demo video, test login. Text prepared below. FREE to write. NEEDS THE OWNER to submit.
11. Security and compliance questions: what data is stored, for how long, where, and how deletion works. NEEDS THE OWNER to confirm.
12. Slack's guidelines call apps that export or back up message data unsuitable (round 12, VERIFIED there from Slack's page). The message index is a risk for a listing. Either stop storing message text for the sold app, or keep only messages that mention the app, with a short retention. Decide before submitting. NEEDS THE OWNER.
13. Wait. UNVERIFIED: several weeks, with rounds of feedback.

## Prepared texts for Slack

### Short description (about 10 words)

> Your store and ad numbers, and what to do next.

### Long description

> [PRODUCT] brings your ad spend, store sales and email results into one place. The Slack app puts the daily summary and the things that need a decision where your team already talks.
>
> - A morning summary in the channel you pick: sales, spend and how they compare with your goal
> - A heads up when an ad is over its cost goal, with a button to open it in [PRODUCT]
> - Mention the app with a question about your numbers and get an answer in the thread
>
> The app posts only in channels you add it to. Changes to ad accounts are made in [PRODUCT] by a person, not from Slack.

### Scope reasons (smallest set)

> chat:write: to post the daily summary and alerts in the channels the workspace chose, and to reply in a thread when mentioned.
> app_mentions:read: to see messages that mention the app so it can answer them.
> channels:read and groups:read: to show the list of channels in [PRODUCT]'s settings so an admin can pick where reports go.
> users:read and users:read.email: to match a Slack member to their [PRODUCT] login by email, so an alert can name the right person.
> files:write: to attach a chart image or a report PDF to a message.
> channels:history and groups:history (only if thread context is kept): to read the other messages in a thread the app was mentioned in, so the answer fits the conversation. The app does not read channels it has not been added to.

### Data questions

> What data from Slack do you store? The workspace id and name, the bot token, the ids and names of channels chosen for reports, and member ids matched to [PRODUCT] logins. [If the message index stays: the text of messages in channels the app was added to, for [N] months.]
> Where? Cloudflare, United States.
> How is it deleted? On uninstall we delete the token at once and the rest within 30 days. A workspace admin can also ask at [PRIVACY EMAIL].

---

# What can be done today without the owner

1. Replace the Shopify section of the live privacy policy. The text is in `legal/privacy.md`, section 7. (It still needs someone allowed to push the site.)
2. Fix the "marketing agency" opening in `profit/SUBMISSION.md` with the text in section 6 above.
3. Fill the identity sheet for Meta Business Verification from the company documents, if the team has them.
4. Check which Google Cloud project the Ledger uses.
5. Read the live Meta token's permission list from the access check and correct the list in section 1.
6. Compare the Slack scope list above with the app's OAuth page.
7. Build the demo account all six reviews need.
8. Write the home page text for the product domain, with the privacy link and the Limited Use sentence.

# What only the owner can do, shortest list

1. Pick the company and the name. Everything is verified against them.
2. Start Meta Business Verification (section 1, steps 1 to 5).
3. Check the Google Ads access level and apply for Basic (section 3, steps 1 to 3).
4. Read the mailbox for Google's YouTube answer and Shopify's review mail. Add the Shopify mail filter.
5. Check both TikTok apps' status.
6. Settle the Shopify IP allowlist.
7. Send the Partner Support billing question.

# What I could not verify

- The live state of any review: Google's YouTube verification, both TikTok apps, Shopify since the 2026-11-24 resubmission, the Google Ads access level.
- Which permissions the live Meta token really has, and which scopes the live Slack app has.
- Every platform rule, form wording, wait time and price in this file. They come from general knowledge and the round 12 notes, not from the platforms' pages today.
- Whether Google's Limited Use policy and Meta's Platform Terms allow ad and analytics data to be sent to an AI provider the way the assistant does. This is a legal read.
- The API method list in the Google Ads design document, and whether `catalog_management`, `instagram_basic` and `instagram_manage_insights` are needed.
