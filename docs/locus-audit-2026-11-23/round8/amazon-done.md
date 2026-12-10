# Round 8: Amazon and Data Dive, what was done in Cole's browsers

Written 2026-11-24. Tags: **Verified (where)** = seen on that page today. **Not verified** = could not see it, reason given.

Browsers: Mobius Chrome = device 598648c0. Lucky Chrome = device 795a333d.

## Straight answer first

**Nothing was sent or submitted.** No invite, no application, no agreement box, no form field typed. No password, code or payment detail was typed. Nothing was deleted. Everything below is a read.

Why, in plain words:
1. **The Lucky invite and the Amazon application both need Cole's own yes, typed in a chat he is in.** This job reached me as a relayed script task. The quoted "you can send it" inside a relayed task does not count as his approval under the rules I run on (sending in his name, adding a login to an account, accepting an agreement, opening a new account). Same reason as round 7.
2. **The Amazon developer sign up could not be finished from the draft anyway.** The first step (developer.amazon.com) asks for things that are not in amazon-access.md: a street address, city, zip, state, phone number, and "Sole Proprietorship or Business". It also says government ID checks may follow. Verified (form read today, see section C).

What it takes to finish: Cole types in the main chat "yes, send the Lucky invite" and "yes, file the Amazon Ads application, address is ..., phone is ...". Or he does the two clicks himself (steps at the bottom).

---

## A. Lucky (Lucky Chrome)

### Invite: NOT sent
- The "Add Employee" form is still open and empty in Cole's tab (`sellercentral.amazon.com/account/permissions#/add-user`). Verified.
- Form reads: "Invite new employees to Lucky Wedges by email or link. After they accept, you'll be able to grant them roles." Fields: Name, Email. Verified.
- Amazon's warning on the form: "Secondary users can see sensitive data. Do not add someone as a secondary user unless they work directly for your company. If you work with providers on Service Provider Network, add them as Service Providers and not secondary users." Verified.
- Users today: Hamza, Arin Meyer, Hayeda Khalili (Contributors), Lucky Golf admin@luckygolf.com (Owner). Open invites: only Dan Martin, dan@luckygolf.com. No invite for cole@go-mobius-digital.com exists yet. Verified (Manage Employees, Open Invites).
- Whether Send Invite asks for a password or code: not verified (not pressed).

### "What are you talking about for the Lucky ads thing?" The answer
**Lucky's Amazon ads are not running at all. Every campaign is paused, and has been for a long time. The expired card is real but it is not what stopped them.**

- Banner, word for word: "Your credit card has expired. The credit card associated with your billing account in United States has expired. To continue advertising without interruption, update your credit card information in payment settings." Verified (advertising.amazon.com Campaigns, account "Lucky Wedges, Sponsored ads, multiple countries", entity ENTITY3A64KNYP2FCNY).
- Payment method: "Credit or debit card, Action required, AmericanExpress ending 1003, Expiry date: 9 - 2025, United States". A second profile "Seller account balance, Local deduction, 2 countries". Verified (Billing settings).
- Billing overview: United States "Needs attention", Brazil "Needs attention", Canada "Active", Mexico "Active". Every amount is $0.00, nothing overdue, no unpaid invoices. Verified (Billing).
- Campaigns: 114 campaigns (all but archived). Filter "Enabled" returns "No Matching Rows". So 0 campaigns are switched on. The ones on screen are Sponsored Products, Manual Targeting, status "Paused", start date Dec 5, 2022, $5.00 daily. Verified.
- Delivery: Nov 17 to 23: 0 impressions, 0 clicks, $0.00 sales. Oct 25 to Nov 23 (last 30 days): chart says "No data". Jan 1 to Nov 24, 2026: 0 impressions, 0 clicks, $0.00 sales. So every one of the last 30 days is zero, and so is the whole year. Verified.
- Since when: Billing > Statements shows "No statements" for 2026 and for 2025. So Lucky has not been billed for Amazon ads since at least the end of 2024. The exact day they were paused, and who paused them: not verified (change history not opened).
- What fixes it: two things, in this order. (1) Someone decides Lucky should advertise on Amazon again and turns campaigns on (or builds new ones; the old ones are 2022 builds at $5 a day). (2) Before that, put a live card on the US billing profile, because the Amex ending 1003 expired in Sep 2025 and US ads will not serve on it. I did not touch billing.

---

## B. Bonk (Mobius Chrome). Signed in now

- Login cole@go-mobius-digital.com now reaches Seller Central. It sees two seller accounts: **BONK Golf** and **Dartee Golf**. Verified (Select an account page).
- I picked BONK Golf > United States to read it. Amazon notes "Your marketplace selection was changed. This will also affect any other tabs you have open." Cole's own Amazon tab was sitting on the account picker, so nothing of his moved.
- Account name: **BONK Golf**. Marketplace: **United States**. Also live: Canada, Mexico, Brazil. Australia, Egypt, Japan, Saudi Arabia, Singapore, UAE, UK show "pending registration". Account health badge: Healthy. Verified.
- Home page numbers seen: today's sales $517, 15 units; active listings 76/83; net proceeds month to date $12,233; open orders 8; feedback 3.5/5. Verified.
- **Cole is a secondary user.** Manage Employees:

| Name | Email | Role | Status |
|---|---|---|---|
| Cole Wetzler | cole@go-mobius-digital.com | Contributor | Active |
| Evolved Commerce | bonkgolf@evolvedcommerce.com | Contributor | Active |
| Connor Hurst | connor@bonkgolf.com | Contributor | Active |
| Erin King | erin@bonkgolf.com | Contributor | Active |
| Samantha Yaldo | Samantha.yaldo@plantemoran.com | Contributor | Active |
| Ismail Lateef | lateefola5714@gmail.com | Contributor | Active |
| Floyd | sales@bonkgolf.com | **Owner** | Active |

  Verified. The primary user is Floyd (sales@bonkgolf.com), as guessed in round 6.
- Cole's permissions: his login can open Manage Employees and the "Edit User Permissions" page for himself, so it has the user permissions right. The full tick list of his permissions: not verified (a tour pop up covered the page and I did not page through it).
- **Brand Registry / Brand Analytics: yes.** Marketing > Brand analytics opens. Search Query Performance loads with Brand "BONK Golf", week 47 (Nov 15 to 21). Tabs: Customer Journey Analytics, Customer Loyalty Analytics, Search Analytics, Consumer Behavior Analytics. Verified.
- **Develop Apps: blocked for this login.** `sellercentral.amazon.com/sellingpartner/developerconsole` shows "Access Required. You don't have the right permissions to access this page. Reach out to your account owner or administrator... Access to this feature might be restricted to the account owner". Verified. So only Floyd can register a developer profile for Bonk. Solution Provider Portal not opened (would be a second sign in).
- **Apps already authorised** (Settings > Manage your apps). Verified:

| Developer | App | Status | Authorised |
|---|---|---|---|
| Codisto | Shopify Marketplace Connect | Active | Sep 23, 2026 |
| Rutter API | Rutter | Active | Jan 10, 2026 |
| White Sand SRL | (app name not read) | Active | Sep 17, 2026 |
| eComEngine | (app name not read) | Disabled | Dec 5, 2024 |

  **Triple Whale is NOT authorised on Bonk's Seller Central.** That is why Triple Whale's Amazon table is empty for Bonk.
- **Ads console.** Account "BONK Golf, Sponsored ads, Multiple countries". Account ID `amzn1.ads-account.g.8klavulho60jx7pmgcamal1d6`. Entity id `ENTITYM2DNZFUHNBFA` (from the page links). The same login also sees a second ads account, "Dartee Golf, Multiple countries". Verified. API profile ids: not verified (only show through the API).
- Bonk's ads are live: last 7 days on the Seller Central home card: sales $2,802.92, spend $452.50, cost per click $0.53, ROAS 6.19, 102,707 impressions, 861 clicks. Verified.

---

## C. Amazon Ads API application: NOT submitted

### What I checked, signed in as cole@go-mobius-digital.com in the Mobius Chrome

1. **developer.amazon.com: no developer account exists yet for this login.** Opening the Login with Amazon console sends you to "Amazon Developer Registration". Verified. The form, field by field:
   - Full legal name (prefilled "Cole Wetzler"; "should be same as it appears on your government-issued ID")
   - Primary email address (prefilled cole@go-mobius-digital.com)
   - Country
   - "This account identifies as a": Sole Proprietorship or Business ("select 'Business' if you are submitting information on behalf of a corporate entity")
   - Customer facing business name
   - Address line 1, Address line 2, City, Postal code, State
   - Customer support email (tick box "Same as primary email address")
   - Phone number
   - "What are you most interested in?": Alexa / Fire TV apps / Other or Unsure
   - Marketing emails tick box (optional)
   - Button "Agree and Continue": "By clicking Agree and Continue, I agree to the Amazon Developer Services Agreement"
   - Notes on the page: "you will be required to complete identity verification to submit apps. Please have your government-issued ID readily available." and "Amazon may request additional validation for Appstore developer account".
   - No fee and no payment field on the page. Verified.
   - **Missing from the draft:** street address, city, zip, state, phone. I do not have them and did not guess.
2. **The Ads API request form opens for this login** at `advertising.amazon.com/partner-network/register-api` (it shows inside the BONK Golf ads console). The fields match the round 6 draft exactly: Company legal name, Company website (must begin https://), Country of incorporation, Brand name, Countries, the six relationship choices, the two free text questions, scope (Advertising / Data provider), the consent box "I have read and consent to the Amazon API License Agreement and Data Protection Policy", and "Submit for review". No fee, no payment field. Verified. Left empty.
3. The page's own note: "Sign in with the account you want to use as your advertising developer account before proceeding, as this account will be linked to your applications in developer.amazon.com... only the account creator can complete initial onboarding." So the developer sign up in step 1 comes first, under the same login. Verified.
4. Partner Network "Join" form: not opened. Not verified.

### Copy of what would be submitted (nothing has been yet)

Developer registration: Full legal name Cole Wetzler; email cole@go-mobius-digital.com; Country United States; identifies as Business; business name Mobius Digital; address and phone FROM COLE; support email same as primary; interest Other/Unsure; marketing box unticked.

Security profile: name "Locus by Mobius Digital"; description as in amazon-access.md section 4; privacy link = the Locus privacy policy link (Cole to paste, still not looked up).

Ads API form: Company legal name Mobius Digital LLC (name seen on the Shopify partner account, round 7); website https://go-mobius-digital.com (Cole to confirm); Country of incorporation United States; Brand name Mobius Digital; Countries United States, Canada, Mexico; relationship "Agency and plan to use the Amazon Ads API to manage advertising for my clients"; the two answer texts word for word from amazon-access.md section 4; scope Advertising only; consent box; Submit for review.

Confirmation or case id: none, nothing was filed.

---

## D. Data Dive (Mobius Chrome)

- Signed in now (a "Log Out" button shows). Verified.
- **The account has no plan at all.** Every address I tried (`/`, `/account`, `/api-key`) lands on `2.datadive.tools/subscription/subscribe`: "Choose the plan that's right for you. The best tools to improve your Amazon sales. No commitments, cancel anytime." That is the "starter" message Cole saw: it is the pay wall, and Starter is simply the cheapest plan on it. Verified.
- Prices, monthly (annual price per month in brackets, "Limited time: 16% OFF"). Verified:

| Plan | Per month | What it lists | API |
|---|---|---|---|
| Starter | $39 ($32.50) | Up to 100 niches, 15 competitors per dive, track 25+ keywords, 10+ AI listings, knowledge base support | **No** |
| Standard | $149 ($124.17) | Up to 500 niches, 30 competitors per dive, track 1,000+ keywords, 50+ AI listings, best effort support | **Yes, "API Access"** |
| Enterprise | $490 ($408.33) | Up to 100,000 niches, 50 competitors per dive, track 12,000+ keywords, 250+ AI listings, priority support | Yes |

- API / integrations page: cannot be opened without a plan (`/api-key` goes to the pay wall). API access starts at Standard. Verified.
- Data for Bonk (niches, keywords, rank tracking): **none visible.** Nothing in the tool opens without a plan, and this is a fresh account, so there are no saved Bonk niches in it. Whether Hamza or Bonk has a separate paid Data Dive account with Bonk data in it: not verified.
- I did not press any "Get ..." button.

---

## What still needs Cole

1. **Lucky invite** (30 seconds): Lucky Chrome, the open Add Employee tab: Name `Cole Wetzler`, Email `cole@go-mobius-digital.com`, Send Invite. Or type "yes, send the Lucky invite" in the main chat.
2. **Amazon Ads API:** type a yes in the main chat with the business address and phone for the developer sign up, confirm the legal name "Mobius Digital LLC" and the website, and paste the Locus privacy policy link. Then it is three forms, about 10 minutes. He should expect a possible ID check.
3. **Lucky Amazon ads:** decide if Lucky should run Amazon ads at all. If yes: new card on the US ads billing profile (his typing, not mine), then turn campaigns on.
4. **Bonk store data:** ask Floyd (sales@bonkgolf.com, the Owner) to connect Amazon Seller Central inside Triple Whale. Cole's login cannot register a developer app on Bonk.
5. **Data Dive:** decide Starter $39 (look only, no API) or Standard $149 (API for Locus). Ask Hamza first if he already pays for one.
6. Old open invite on Lucky for Dan Martin: keep or remove (his call, untouched).

## Tabs

- Lucky Chrome: Cole's three tabs are still there. His third tab (Account access & settings) now shows the Lucky Campaigns page because I loaded it there before opening my own tab. My own tabs are closed.
- Mobius Chrome: Cole's three tabs untouched (Shopify feedback, Amazon account picker, Data Dive plans). My tab is closed.

## Not verified (full list)

- Whether Send Invite on Lucky asks for a password or code.
- The exact date Lucky's campaigns were paused and by whom.
- The reason text behind "Needs attention" for Brazil on Lucky's ads billing (the Details link did not open).
- Cole's full permission list on Bonk; app names for White Sand SRL and eComEngine.
- Ads API profile ids for Bonk, Dartee and Lucky.
- The Partner Network join form.
- The text of the Developer Services Agreement, API License Agreement and Data Protection Policy (not read).
- Mobius's website address and the Locus privacy policy link.
- Whether anyone else holds a paid Data Dive account with Bonk data.
