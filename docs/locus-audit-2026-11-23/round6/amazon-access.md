# Round 6: Amazon access for Bonk and Lucky. What is in place, what to submit, who clicks

Written 2026-11-24. Look only. Nothing was submitted, accepted, typed into a form, or changed. The only file written is this one. Tabs I opened in both Chromes are closed.

Proof tags: **Verified (where)** = I saw it on that page today. **Not verified** = I could not see it; reason given.

---

## The short version

| | Lucky Golf | Bonk Golf |
|---|---|---|
| Seller Central signed in | **Yes** (Lucky Chrome). Verified | **No.** Mobius Chrome stops at Amazon's "Switch accounts" sign in page. Verified |
| Ads console signed in | **Yes.** Verified | **No.** Same sign in page. Verified |
| Is the login the primary user | **Yes, Owner** (admin@luckygolf.com). Verified | Not verified (blocked at sign in) |
| Brand Registry | **Yes.** Brand "Lucky Wedges", Search Query Performance loads. Verified | Not verified |
| Developer profile registered | Not verified. Develop Apps now sends you to a second site that asks for the password | Not verified |
| Triple Whale already connected to Seller Central | **Yes, since Jun 16 2023.** Verified | Not verified (Round 3 found the Triple Whale table empty for Bonk) |

**What blocks the rest:** three sign ins only Cole can do (he types the password or code, I never do):
1. Mobius Chrome, `sellercentral.amazon.com` and `www.amazon.com` (for advertising.amazon.com): click "Cole Wetzler, cole@go-mobius-digital.com" on the Switch accounts page. Unlocks all of Bonk.
2. Lucky Chrome, `solutionproviderportal.amazon.com`: password for admin@luckygolf.com. Unlocks Lucky's developer profile page.
3. Mobius Chrome, `2.datadive.tools`: sign in. Unlocks the Data Dive plan and API key page.

---

## 1. Lucky Golf: what is in place

All verified in the Lucky Chrome today unless marked.

- **Seller Central account:** "Lucky Wedges", marketplace United States. Store display name "Lucky Golf USA". Also has an Amazon.com.mx storefront (amazon.com.mx/shops/luckygolfusa). Account health badge: Healthy. (Seller Central home, Seller Information page)
- **Selling plan:** Professional. (Account Info > Manage Your Services > Selling On Amazon)
- **This login:** admin@luckygolf.com, name "Lucky Golf", role **Owner**, Active. That is the primary user, the one Amazon requires for developer registration. (Settings > User Permissions > Manage Employees)
- **Other users:** Hamza (amazon@upswingservices.io, Contributor), Hayeda Khalili (hayeda@mfrww.com, Contributor), Arin Meyer (arin@ceries.com, Contributor). No Mobius email is on the account, as Cole said. (same page)
- **Apps already allowed to read seller data** (Manage Your Apps): Triple Whale Inc, Active, Jun 16 2023. Rutter API, Active, Jul 31 2025. Wayflyer Ltd, Active, Sep 22 2022. cedcommerce, Active, Nov 9 2026. Buy with Prime, Active, Oct 23 2023. Codisto, Disabled, Apr 4 2024.
- **Brand Registry:** yes. Brand Analytics menu is there (Customer Journey, Customer Loyalty, Search Analytics, Consumer Behavior). Search Query Performance opens with brand "Lucky Wedges" (brand id 641723 in the page address), week 47, Nov 15 to 21.
- **Develop Apps:** the menu no longer lists "Apps and Services > Develop Apps". The old address shows "You are being redirected to the Solution Provider Portal, our dedicated portal for developers and service providers", then lands on a sign in page at **solutionproviderportal.amazon.com** asking for admin@luckygolf.com's password. I stopped there. So whether a developer profile exists, and the exact role list on screen, are **not verified**.
- **Ads console:** reachable. Account "Lucky Wedges", "Sponsored ads, Multiple countries".
  - Account id: `amzn1.ads-account.g.ds2nei2ucymjvxpz55pzgm836`
  - Entity id: `ENTITY3A64KNYP2FCNY`
  - Only one sponsored ads account in the switcher.
  - API profile ids (the numbers the Ads API uses) are **not verified**: they only show through the API itself.
- **Needs Cole's eye, separate from this job:** the ads console shows a banner, "Your credit card has expired. The credit card associated with your billing account in United States has expired." I did not open payment settings.

Side note: the Seller Central help chat panel was open on the Lucky pages showing a line "add a user or employee" stamped 1:59 PM. I typed nothing into it and did not touch it.

## 2. Bonk Golf: what is in place

- `sellercentral.amazon.com/home` in the Mobius Chrome redirects to `sellercentral.amazon.com/ap/signin` showing "Switch accounts: Cole Wetzler, cole@go-mobius-digital.com". Verified.
- `advertising.amazon.com/cm/campaigns` redirects to `www.amazon.com/ap/signin` with the same chooser. Verified.
- Per the look only rule I stopped at both. So for Bonk nothing else is verified: account name, marketplace, whether cole@ is primary or secondary (almost surely secondary, the owner is likely Floyd: guess), Develop Apps, Brand Registry, ad entity ids.
- Once Cole clicks his name there (and enters a password or code if asked), a second look pass takes about 10 minutes.

## 3. Data Dive

- `2.datadive.tools` in the Mobius Chrome shows the public landing page with "Sign Up". `2.datadive.tools/api-key` redirects to `2.datadive.tools/sign-in`. **Not signed in.** Verified.
- Plan, linked Seller Central account and API key page: **not verified**. Round 5 pricing stands (Starter $39 has no API, Standard $149 has it).
- `developer.datadive.tools` returns "Missing Authentication Token" in the browser too. No public docs page. Verified.

---

## 4. Amazon Ads API: exactly what to submit

### What I read today

- **The application form itself.** Verified in the Lucky Chrome at `advertising.amazon.com/partner-network/register-api` (the "Direct advertiser > Request API access" button). I read it and typed nothing.
- **Amazon's steps.** Verified at `advertising.amazon.com/API/docs/en-us/guides/onboarding/create-lwa-app` and `.../apply-for-access`.
- **The partner route form** ("Request API access via Partner Network" > "Join the Partner Network") stops at the Amazon sign in page in the Mobius Chrome. Its fields are **not verified**. Amazon's guide says partners register in the Partner Network, then Partner Network Console > API Applications > Request API Access > "Complete the application form. Select Submit for review."

### What the form says at the top (word for word, it matters)

"Amazon Ads allows one client ID per company, which can be shared among unlimited users... only the account creator can complete initial onboarding. You should never share your Login with Amazon client secret or Ads API access token with external parties, including agencies and tool providers. Third parties must obtain their own Ads API access credentials."

So: **Bonk cannot hand Mobius its keys. Mobius needs its own access.** One Mobius application covers every client, Bonk and Lucky included.

### Recommended: one application, in Mobius's name, as an agency

**Who clicks:** Cole, signed in as cole@go-mobius-digital.com. Amazon: "only the original creator of the Amazon Developer account may complete the initial onboarding sequence", and the link between that login and the API access "cannot be changed once it is set". Use the Mobius email, not a personal one.

**Click 1. developer.amazon.com > Sign in > developer registration form.**
Commits to: the **Amazon Developer Services Agreement**. No fee. Fields on that page: not verified (not opened; it would start an account). Expect name, company, address, phone.

**Click 2. Developer Console > Login with Amazon > Create a New Security Profile > Save.** (fields verified from Amazon's guide)

| Field | Proposed answer |
|---|---|
| Security Profile Name | Locus by Mobius Digital |
| Security Profile Description | Locus is Mobius Digital's reporting and campaign management platform for the ecommerce brands it manages. Brands sign in with Amazon to let Locus read and manage their Amazon Ads account. |
| Consent Privacy Notice URL | The Locus privacy policy link already used for the Shopify and Google reviews (Cole to paste; I did not look it up) |

Commits to: nothing new. It creates a client ID and client secret. Keep the secret in Locus only.

**Click 3. Partner Network: advertising.amazon.com/partners/network > Join the Partner Network.**
Amazon's own steps (verified on that page): pick the person "authorized to accept the Partner Network terms and conditions", fill the registration form "with information required to identify your business", then "Review and accept the Partner Network terms and conditions". Commits to: the **Amazon Ads Partner Network terms**. No fee stated. Form fields: not verified (sign in wall).

**Click 4. Partner Network Console > API Applications > Request API Access > Advertising API tab > Request API access > fill > Submit for review.**
The fields below are the ones on the form I read. The partner version is expected to match but is not verified. It also asks, at the bottom, which Login with Amazon app to link: pick "Locus by Mobius Digital".

| Field | Type | Proposed answer |
|---|---|---|
| Company legal name | text | Mobius Digital's legal entity name (Cole to confirm the exact name, LLC or Inc) |
| Company website | text, must start with https:// | https://go-mobius-digital.com (Cole to confirm this is the public site) |
| Country of incorporation | dropdown | United States |
| Brand name | text | Mobius Digital |
| Countries | checkboxes: Canada, Mexico, United States, then Europe, Asia Pacific, Middle East / Africa, Brazil | Tick **United States, Canada, Mexico**. Lucky's ad account is "multiple countries" and has a Mexico storefront. Leave the rest |
| Relationship and intended use | one choice of six | **"Agency and plan to use the Amazon Ads API to manage advertising for my clients"** |
| What specific solution(s) do you plan to build using the Amazon Ads API? | free text | see below |
| Which advertising processes are you aiming to automate? | free text | see below |
| Scope | checkboxes | Tick **"Advertising - Manage advertising campaigns and creative, and receive advertising reporting metrics."** Do NOT tick "Data provider" |
| "I have read and consent to the Amazon API License Agreement and Data Protection Policy" | checkbox | Tick (this is the commitment, see below) |
| Submit for review | button | Press |

The other five choices under relationship, for the record: advertiser who does not sell on Amazon; Amazon seller for my own business; Amazon vendor; author; developer or solution provider licensing software.

**Text for "What specific solution(s) do you plan to build":**

> Mobius Digital is a marketing agency that manages Amazon Ads for ecommerce brands (currently golf and sports brands selling on Amazon US). We run an internal platform called Locus that our media buyers and our clients use every day. With the Amazon Ads API, Locus will pull Sponsored Products, Sponsored Brands and Sponsored Display reporting (campaign, ad group, keyword, target, search term and product level) into one dashboard next to each brand's other channels, so our buyers can see spend, sales, ACOS and wasted search terms per product each morning. In a second phase our buyers will pause campaigns and adjust budgets and bids from Locus, with every change logged and reversible. Locus is used only by Mobius staff and the brands we manage. It is not sold or licensed to third parties. Each brand grants access through Login with Amazon and can revoke it at any time.

**Text for "Which advertising processes are you aiming to automate?":**

> 1. Daily reporting: scheduled pulls of campaign, keyword, search term and advertised product reports, replacing manual CSV downloads from the ads console. 2. Waste detection: flagging search terms and targets that spend without sales so a buyer can review them. 3. Budget and status changes: pausing or resuming campaigns and moving daily budgets, always started by a person, never fully automatic. 4. Client reporting: weekly summaries of Amazon ad results beside Meta, Google and store sales.

**What the consent box commits Mobius to:** the **Amazon Ads API License Agreement** and the **Amazon Ads API Data Protection Policy** (both linked on the form; I did not open and read them in full, so the specific duties are not verified). No fee: "There are no additional fees from Amazon Ads to use the API" (verified, about-api FAQ).

**Wait:** "Review of your application may take up to 1 business day" (verified, Amazon's apply-for-access guide). Round 5's "several weeks for an agency" came from a third party and is not what Amazon's page says. The Partner Network sign up may add its own review: not verified.

**After approval:** Amazon emails a link to assign the access to the Login with Amazon app. Then per brand, someone with that brand's ad account signs in once through Locus: admin@luckygolf.com for Lucky, cole@go-mobius-digital.com (or Hamza) for Bonk if that login can see Bonk's ad account (not verified).

### Not recommended: Lucky applies on its own as a seller

The same form under admin@luckygolf.com with "Amazon seller and plan to use Amazon Ads API for my own business" would work for Lucky alone, but those keys may not be shared with an agency (Amazon's words above), it is a second set of keys to look after, and it does nothing for Bonk.

---

## 5. Selling Partner API (store data: visits, conversion, search share, repeat buyers, stock, fees)

This is per brand, in the brand's own Seller Central, and Amazon says the primary user must do it (Round 5, verified there).

**Changed since Round 5 (verified today):** Develop Apps now lives in the **Solution Provider Portal** (solutionproviderportal.amazon.com), reached from Seller Central by redirect. Amazon's guide: "If you've already migrated to Solution Provider Portal, sign in to the portal, select Settings, then choose Developer Profile."

**Faster path for Lucky first:** Triple Whale is already authorised on Lucky's Seller Central since Jun 16 2023. Check Triple Whale's Amazon tables for Lucky before filing anything. Sessions, conversion and fees may already be there. Not checked today.

### The developer profile form (sections verified from Amazon's guide at developer-docs.amazon/sp-api/docs/register-as-a-private-developer; the exact on screen questions are not verified, password wall)

| Section | Proposed answer |
|---|---|
| Contact Information | Lucky: Lucky Golf, admin@luckygolf.com, company address and phone (Cole to fill). Bonk: the owner's details |
| Data Access | **"Private Developer: I build application(s) that integrate my own company with Amazon Services APIs"** |
| Roles | Tick **Brand Analytics, Inventory and Order Tracking, Amazon Fulfillment, Finance and Accounting, Product Listing**. Do NOT tick Direct to Consumer Shipping, Tax Remittance, Tax Invoicing (restricted, need buyer personal data) |
| Use Cases | text below |
| Security Controls | answers below |
| Checkbox | "read and agree to the **Solution Provider Portal Agreement, Acceptable Use Policy, and the Data Protection Policy**" |
| Register | button |

**Use case text (Lucky; swap the brand name for Bonk):**

> Lucky Golf sells golf clubs and accessories on Amazon US. We are connecting our own internal reporting dashboard to our own seller account so we can see Amazon next to our website sales. We will read: the Sales and Traffic report (units, sales, sessions and conversion per product per day) to tell traffic problems from listing problems; Brand Analytics reports (Search Query Performance, Search Terms, Repeat Purchase, Market Basket) to track search share and repeat buyers for our registered brand; FBA inventory to plan restocks; settlement and fee data to calculate true profit per product; and listing data to match products to our catalog. The integration is read only. It does not create or change listings, prices or orders. We do not request or store buyer names, addresses, emails or phone numbers, and we do not use any restricted role. Data is used only for our own business reporting and is not sold or shared with other parties.

**Security answers (typical questions on this form; wording not verified. Every answer must be true of Locus before it is sent, so check each against the code first):**

- Does the app handle buyer personal data: **No.**
- Is data encrypted in transit: Yes, HTTPS/TLS only.
- Is data encrypted at rest: Yes if the keys sit in Cloudflare Worker secrets and the data in D1 (confirm in `account-health/worker`).
- Who has access: named Mobius staff only, each with their own login; client logins see only their own brand.
- Network controls: hosted on Cloudflare Workers, no public database port.
- Credential handling: refresh token and client secret stored as server side secrets, never in the browser or in git.
- Incident response: we notify Amazon (security@amazon.com) within 24 hours of any suspected data incident. Only claim this if Cole agrees to hold to it.
- Data retention: report data kept while the brand is a client; removed within 30 days of a removal request.

**One honest risk (same as Round 5):** a private app is for the seller's "own company". For Lucky, Cole runs both sides, so the use case above is plainly true. For Bonk, Mobius holding Bonk's keys as their agency is common but I found no Amazon page that allows it. Not verified. For Bonk the safer first move is Triple Whale's Seller Central connection.

**What it commits to:** the three documents in the checkbox. Cost: none found. Review time: Amazon states none; if Amazon asks a question it must be answered within 5 days or the case closes (verified).

**After approval:** same owner adds an app, presses Authorize, and passes the refresh token, client ID and client secret to Cole.

---

## 6. Who clicks what, in order

| # | Who | Where | What | Commits to |
|---|---|---|---|---|
| 1 | Cole | Mobius Chrome, Amazon sign in | Click his name (password or code if asked) | Nothing |
| 2 | Claude | Mobius Chrome | Look pass on Bonk: account, user role, Brand Registry, ad entity ids | Nothing |
| 3 | Cole | developer.amazon.com as cole@go-mobius-digital.com | Developer sign up + security profile (section 4, clicks 1 and 2) | Amazon Developer Services Agreement. Free |
| 4 | Cole | Amazon Ads Partner Network | Join, then request API access with the answers in section 4 | Partner Network terms, API License Agreement, Data Protection Policy. Free |
| 5 | Cole | Lucky Chrome, solutionproviderportal.amazon.com | Type the admin@luckygolf.com password so the developer profile page can be read | Nothing |
| 6 | Cole (as Lucky owner) | Solution Provider Portal > Settings > Developer Profile | Register with the answers in section 5, only if Triple Whale does not already have the data | Solution Provider Portal Agreement, Acceptable Use Policy, Data Protection Policy. Free |
| 7 | Bonk's primary user (likely Floyd, not verified) | Bonk Seller Central | Connect Seller Central in Triple Whale first. Private app later, if ever | Triple Whale's access only |
| 8 | Cole | 2.datadive.tools | Sign in so the plan can be read. Upgrade to Standard ($149) only if Hamza uses it | $110 a month more if upgraded |

With Cole's yes and him present for the password, code and agreement boxes, I can fill steps 3, 4 and 6 from this page. The agreement checkboxes and Submit are his clicks or need his typed yes per box.

## Not verified (full list)

- Everything about Bonk's Seller Central and ads account (sign in wall).
- Whether Lucky already has a developer profile, and the exact on screen role list and security questions (password wall at solutionproviderportal.amazon.com).
- The Partner Network registration form and the partner version of the API request form (sign in wall). The field list in section 4 is from the direct advertiser form.
- The developer.amazon.com registration fields.
- The full text of the API License Agreement, Data Protection Policy, Partner Network terms and Solution Provider Portal Agreement. Not read.
- Ads API profile ids for Lucky and Bonk.
- Mobius's legal entity name and public website address.
- Data Dive plan, linked account and API key page (signed out).
- Whether Triple Whale's Amazon tables hold Lucky's sessions and fees.
- Each security answer in section 5 against the real Locus setup.
