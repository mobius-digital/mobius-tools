DRAFT written by an AI assistant on 2026-11-25. Not legal advice and not reviewed by a lawyer. Have a lawyer read it before anyone relies on it.

# Legal drafts for selling [PRODUCT]: read this first

## The answer in five lines

1. Four drafts are here: terms, privacy policy, data agreement, sub-processor list. They are a brief for a lawyer, not finished papers.
2. The drafts describe the product the owner wants to sell. In 17 places that is ahead of what the code does today. The list is below. Each line must be built or cut before publishing.
3. The data agreement's security annex is the exception. It is written to match the code today, including what is missing.
4. The current public pages (`legal/index.html`, `privacy/index.html`, `legal/data-processing-addendum.md`) say things that are no longer true. They are live now and the Shopify app is in review against them.
5. Nothing was submitted, published or changed. These files sit in `docs/`, which is never committed.

## What each file is

- `terms.md`. Terms of service. Accounts, the $299 and $499 plus $79 plans, trials, cancel and refund, acceptable use, who owns the data, AI limits, third party platforms, confidentiality, warranty disclaimer, a liability cap at 12 months of fees, indemnities, ending and the export and deletion window, governing law blank.
- `privacy.md`. Product privacy policy. What is collected, why, who gets it, how long, rights under US state laws and GDPR and UK GDPR, cookies and browser storage as the app really uses them, the Google, Meta and Shopify statements those platforms require.
- `dpa.md`. Data processing agreement for the chain brand, agency, [COMPANY]. Roles, instructions, sub-processors and change notice, security as it really is, breach notice, deletion, audits, transfer clauses as a placeholder.
- `subprocessors.md`. Part 1 is the public list. Part 2 is the evidence from the code with file and line, plus the map of personal data stored. Part 2 is internal.
- `../approvals.md`. The platform approval checklists (Meta, Google, TikTok, Amazon, Shopify, Slack) with prepared answers.

[PRODUCT] and [COMPANY] are blanks on purpose. Neither is decided.

## How the facts were checked

- VERIFIED by reading code today: every outside service in `subprocessors.md` Part 2, the Google scopes, the Meta permission list, the Shopify scopes, the browser storage keys, no cookies set.
- VERIFIED by a read only query on the live database today: 121 tables. `tw_orders` has 53,830 rows and 44,823 different customer ids, from 2025-09-01. `slack_msg` has 11,053 rows from 2025-10-09. 81 meetings. 3 signed agreements. `survey_responses` does not exist yet. Column names for ten tables. No row contents, no settings values and no token columns were read.
- Taken from the round 12 audits and NOT re-checked: everything in the security annex (source `round12/security.md`), the public repo finding, the DNS and email facts.
- NOT verified at all: every statement about what a platform's policy requires, every wait time, every state or EU law point. Those are from general knowledge. The lawyer and the platform's own pages decide.

## Statements in the drafts that are NOT true yet

Build it, or cut the sentence. "Where" is the draft section. "Today" is what the code does.

1. **Export of your data.** Where: terms 15.4, dpa 10.1 and 10.2, privacy 10. Today: no export route exists (round 12 `unthought.md` B2).
2. **Deleting a brand or an account within a set number of days.** Where: terms 15.5 and 15.6, dpa 10, privacy 9. Today: only a Shopify store's rows are deleted on uninstall (PW/worker.js, `redactShop`). There is no delete-a-brand job across the 121 tables and the file bucket.
3. **"A person approves every change to an ad account."** Where: terms 9.2, privacy 5. Today: mostly true, through a proposal and an Apply button. Exceptions found: a rule that resets "Past buyers" spend caps on its own after any budget change (AH/metawrite.js:1292 to 1300, `followBuyerCaps`), scheduled tasks, and the MCP door, which writes as the owner with a static key (round 12 security, finding 5). Terms 9.3 covers rules the customer switches on, but there is no screen that lists active rules. UNVERIFIED: I did not read every write path.
4. **"We do not use your data to train AI models, and our providers do not either."** Where: terms 8.3, privacy 5, dpa 3.4. Today: true for our own use. For providers it depends on each account's terms. The Gemini key may be a free tier key, which can allow Google to use content (round 12 `unthought.md` B9, UNVERIFIED). Higgsfield's terms were not read.
5. **Retention periods.** Where: privacy 9. Today: nothing is trimmed on a schedule. Order rows go back to 2025-09-01 and Slack text to 2025-10-09 because that is when syncing started, not because of a rule.
6. **Sub-processor change notices by email.** Where: dpa 6.3, subprocessors Part 1. Today: no list of people to notify and no product mail service.
7. **Breach notice within 72 hours, sent to a security contact.** Where: dpa 9. Today: no incident plan, no `security@` address, no error tracking or monitoring that would find a breach (round 12 `unthought.md` B4, B12).
8. **Your own platform connections, under your own agreement.** Where: dpa 6.6, terms 10.1, subprocessors Part 1 section B. Today: Meta, Triple Whale, Google, Slack and Asana all run on one credential belonging to the seller (round 12 security, finding 7). An outside customer cannot connect its own.
9. **Roles and "remove a person's access".** Where: terms 3.2 and 3.3. Today: two team roles, anyone on the seller's Google domain is an admin, a session lasts 30 days and cannot be ended (round 12 security, findings 4 and 12).
10. **Sign in other than Google.** Where: terms 3.1 leaves a blank. Today: Google only, plus a shared password and a master token that must go.
11. **Billing: plans, trials, the billing page, failed payment handling, tax.** Where: terms 4, 5, 6. Today: none of it exists. Stripe only invoices the seller's own retainers (AH/newclient.js:463 to 513). The AI allowance in terms 4.3 has no meter.
12. **No mixing of data between customers.** Where: terms 8.4. Today: there is no tenant in the data model, so two customers would share one database. Some screens compare a brand with "accounts we run" (AH/market.js, round 12 `unthought.md` A3). Fine inside one agency, not fine across customers.
13. **Staff access only with a logged, time limited grant.** Where: terms 11.5 (marked as a target). Today: the seller's staff and its master token can open every brand, and there is no general audit log.
14. **"We store the notes, not the full transcript."** Where: privacy 3 item 7, dpa Annex 1. Today: true for the `p_meeting` table (no transcript column). NOT checked: whether the assistant's own tables (`strat_fact`, `strat_run`, `strat_report`) keep transcript text.
15. **The Shopify paragraph.** Where: privacy 7. Today: the draft is correct, and the live policy at `privacy/index.html` is wrong in three places ("four read-only permissions", "not listed on the App Store", "no individual customer records"). Fix the live page now. The app is in review.
16. **"No shopper names, emails, phones or addresses."** Where: privacy 3 item 2, dpa Annex 1. Today: true for order rows (columns checked). But Slack text, survey free text and meeting notes can contain a shopper's name or email if someone typed it. The drafts say so. Also a customer id number is still personal data under GDPR. The old DPA's line "Mobius does not store customer-level personal data" is false and must not be reused.
17. **Fonts and scripts hosted by us; a mail service; a status page; a public demo.** Where: privacy 11 (marked as a target), subprocessors Part 1 (mail service row). Today: Google Fonts and public CDNs, mail from the owner's Gmail, no status page.

Also true but easy to miss: the security annex has a "Not in place today" list of 17 lines. The first one is **encryption at rest of stored tokens**: Shopify, Klaviyo, Clarity, TikTok, Meta page and AI keys sit in the database as plain text. The annex says so. Do not let anyone "tidy" that annex into a list of only good things before the work is done.

## The 10 questions a lawyer must answer

1. **Which company signs?** Is [COMPANY] the agency, or a new company? If new, who owns the code and the name, and is there a licence between the two? What must be in place before the first invoice?
2. **The conflict.** The seller is related to an agency that may compete with agency customers. What must the terms and the data agreement promise about staff access, use of customer data and benchmarks so that a rival agency can sign? Is terms 11.5 enough?
3. **The liability cap.** Is 12 months of fees enforceable for software that can pause ads and change store prices? Should ad spend loss be excluded by name, as terms 13.2 and 10.4 do? Do data breach and confidentiality sit under the same cap, a higher one, or outside it? What insurance (tech E&O, cyber) should match?
4. **The three party chain.** In the agency edition we are a sub-processor. Do we need anything signed by the brand itself, or is the agency's promise in dpa section 2 enough? Should brands get direct rights against us?
5. **Connected platforms.** Is it right to treat Meta, Google, Shopify, Klaviyo, Slack and the rest as the customer's own providers and not our sub-processors (dpa 6.6)? Does that hold while they run on the seller's shared credentials?
6. **Transfers.** Which SCC modules, which governing law and courts, is a transfer impact assessment needed, and should [COMPANY] self certify to the EU-US Data Privacy Framework? Do we need an EU or UK representative under Article 27 with only a few customers there?
7. **US state privacy laws.** Which apply at our size? Is the service provider wording in dpa 3.3 enough for California and the others? Does a customer id number with order history count as personal data under each, and does anything we hold count as sensitive?
8. **AI terms.** Is terms section 9 enough to put responsibility for an approved change on the customer? What must we say about AI made ad content, about who owns AI output, and about the EU AI Act's transparency duties? Can we promise "no training" for every provider in the list?
9. **Platform terms.** Do Meta's Platform Terms, Google's API Services User Data Policy and Ads API policy, Shopify's Partner Program Agreement and API terms, Slack's API terms and Triple Whale's API terms allow a resold multi customer product to do what this one does? Three risks to read for: storing Slack messages, any cross customer comparison, and AI models reading Google or Meta data.
10. **Billing rules.** Is the refund rule in terms 6.4 valid for business customers in the US, UK, EU and Canada? What do US auto renewal laws require at sign up and before a trial converts? Must Shopify merchants be billed through Shopify? When does sales tax or VAT registration start?

## What to do with these files

1. Fix the three false lines on the live Shopify privacy page today. It is small and the review is open.
2. Pick the company (question 1). Nothing else can be final without it.
3. Send the lawyer this folder plus `round12/security.md` and `round12/unthought.md`.
4. Go through the "not true yet" list with the lawyer. Mark each line: build before launch, or cut from the draft.
5. Publish the privacy policy and the sub-processor page first. Every platform review in `approvals.md` asks for the privacy policy address.
