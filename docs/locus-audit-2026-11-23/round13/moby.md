# Locus AI vs Triple Whale's Moby

Written 2026-11-25. Every Moby claim is marked VERIFIED (I read the page today, URL given) or UNVERIFIED (second hand, or I could not open the source).

## The short version

1. **The old gap is gone.** Moby now acts in Meta, Google, Klaviyo and Shopify with an approval card. "Locus acts, Moby only talks" is no longer true. VERIFIED.
2. **Moby acts wider than Locus.** It can create campaigns, ad sets and ads, edit Google keywords, make Shopify discount codes, change product prices and reply to ad comments. Locus cannot create a Meta campaign and its Google writes are pause, resume and budget only.
3. **Locus knows things Moby cannot.** Slack (client and internal, 365 days back), Asana, Drive, the brief and production board, the agency's own ad rules, and every brand in one place. Moby's context is what sits inside Triple Whale plus what you type in.
4. **Moby's weak spots are price, trust and guardrails.** Actions need the Automate plan (third parties say from about $749 a month, 12 month contract). The usage allowance is not published. Moby's own screen says "Moby can make mistakes." Undo is "ask Moby in chat", not a button.
5. **Nobody has tested the two side by side.** I did not ask Moby a single question (rule: no data queries). Section 4 is the test to run.

## 1. What Moby is today

### Chat
- Plain English questions over the brand's Triple Whale data. It writes SQL behind the scenes ("Text-to-SQL"). VERIFIED: https://kb.triplewhale.com/en/articles/14040778-moby-usage-faqs
- Lives in the Triple Whale app and in Slack. In Slack it answers questions with Triple Whale data. The help page says Slack "is not a replacement for the full Triple Whale app". VERIFIED: https://kb.triplewhale.com/en/articles/15400773-moby-in-slack
- Chats are private by default, can be shared. VERIFIED (title and summary line only): https://kb.triplewhale.com/en/collections/19645564-moby
- Every answer card carries the line "Moby can make mistakes. Please double-check responses." There is a "Report Issue" link under each answer. VERIFIED: https://kb.triplewhale.com/en/articles/11777854-understanding-annotations-and-business-logic-in-moby-ai
- Does Moby read Slack messages, Asana, Drive or email as context? Nothing in the help centre says so. The Context Engine page lists connected data, saved goals, prior Moby chats and uploaded files only. VERIFIED that the list stops there: https://kb.triplewhale.com/en/articles/15180649-context-engine

### Agents, Specialists, Automations
- **Automations** are scheduled Moby jobs: weekly summaries, daily campaign checks, pacing reviews, Slack or email reports, and "action proposals". Each one gets a first "kickoff run" so you can check it before it goes on a schedule. VERIFIED: https://kb.triplewhale.com/en/articles/14717974-moby-automations
- **Rules for ads** are written in plain words, for example "pause any ad with more than $100 spend over the last 7 completed days and ROAS under 1.0". Triple Whale's own help page still has an unfinished "[VERIFY: ...]" note in it about the cap on changes per run. VERIFIED: https://kb.triplewhale.com/en/articles/15465054-let-an-automation-manage-your-ads-with-rules
- **Specialists** (Media Buyer, Creative Director, Conversion Optimizer) are listed as "(Coming Soon)" in the usage FAQ and "as they become available" in the plans page. So not fully out. VERIFIED: https://kb.triplewhale.com/en/articles/16046642-understanding-triple-whale-plans-foundation-automate-and-enterprise
- **"Moby Agents"** still has a help section ("Moby AI Pro & Agents", 4 articles). A search result said Agents are being retired in favour of Automations. UNVERIFIED (search snippet; the article it pointed to now returns 404).

### What data it reads
- Everything connected to Triple Whale: orders, ads, attribution, customers, products, campaigns. Plus saved goals, past Moby chats, uploaded brand files, benchmarks, and Compass (MMM) where bought. VERIFIED: https://kb.triplewhale.com/en/articles/15180649-context-engine
- Retail sales data from 40+ retailers (Target, Walmart, Amazon and others) through a data partner. VERIFIED (summary line only): https://kb.triplewhale.com/en/collections/19645564-moby
- "Sync timing can vary by source". VERIFIED, same Context Engine page.

### What actions it takes
All VERIFIED from one page, dated July 15, 2026: https://kb.triplewhale.com/en/articles/15458840-moby-actions-library-supported-actions-by-platform
- **Meta:** create campaign, ad set, ad, creative, lookalike. Duplicate. Delete. Pause or turn on. Change budget, bid, bid strategy, geo targeting.
- **Google Ads:** create campaign, ad group, search ad, Performance Max asset group. Budgets, status, bidding, keywords, targeting, audiences, conversions, customer lists.
- **AppLovin:** status and budget.
- **Shopify:** publish landing pages, create discount codes, edit product titles, descriptions and images, edit variant prices.
- **Klaviyo:** create an email campaign as "draft, immediate, or scheduled". That is the only Klaviyo action listed. No flow changes.
- **Meta ad comments:** hide, delete, reply.
- **Triple Whale audiences:** create a segment, sync it to ad or email platforms.
- TikTok is not in the actions list. The usage FAQ does say Moby can publish a creative to "Meta, Google, or TikTok". VERIFIED: https://kb.triplewhale.com/en/articles/14040778-moby-usage-faqs

How approval works:
- An approval card shows the action, the reason, a details view, and three choices: Approve, Reject, or "No, and tell Moby what to do differently". VERIFIED: https://kb.triplewhale.com/en/articles/15458816-review-and-approve-moby-actions
- Not every action waits. "Some actions may run automatically, while others may require review." There is an "Ask every time" switch. VERIFIED: https://kb.triplewhale.com/en/articles/15458945-will-moby-make-changes-to-my-accounts-without-my-approval
- Undo has no button. You "ask Moby in chat to restore the previous setting" or fix it by hand. VERIFIED: https://kb.triplewhale.com/en/articles/15458933-can-i-undo-a-moby-action-after-it-runs
- There is an Actions log with status pending, approved, rejected, expired or failed. VERIFIED, same approval page.
- Actions and Automations are on the Automate and Enterprise plans, not Foundation. VERIFIED: https://kb.triplewhale.com/en/articles/16046642-understanding-triple-whale-plans-foundation-automate-and-enterprise

### Other things it makes
- Images and videos (Foundation and up). Image editing, landing pages and "Creative Studio" (Automate and up). "Mini Apps" on your data. VERIFIED, plans page above.
- A BFCM "Command Center" with a sale plan and competitor watch. VERIFIED (title and summary line only), Moby collection page.

### Models
- Triple Whale picks the model on Foundation. No model picker. Automate and Enterprise can pick from the full library. VERIFIED: https://kb.triplewhale.com/en/articles/16207662-how-moby-ai-model-selection-works
- That same page says "Claude Opus may use roughly 4x more usage" without a clearly better result. So Claude models are in the library. VERIFIED, same page.
- The pricing FAQ says Moby "doesn't compete with Claude, ChatGPT, or Gemini. It orchestrates them." VERIFIED: https://www.triplewhale.com/pricing
- OpenAI is a named data subprocessor and does not train on customer data. VERIFIED: https://kb.triplewhale.com/en/articles/10201954-does-moby-share-data-with-openai
- Which exact model answers a Foundation chat: UNVERIFIED (not published).

### Price and the credit system
- Plans: Free, Foundation, Automate, Enterprise. No dollar prices on the pricing page. Buttons say "Book a walkthrough". VERIFIED: https://www.triplewhale.com/pricing
- Price depends on annual GMV plus the plan. Paid plans are 12 month contracts, billed monthly or yearly (yearly gets two months free). VERIFIED, pricing page FAQ.
- Dollar figures: Foundation from about $219 a month and Automate from about $749 a month at the smallest GMV band. UNVERIFIED (third party review: https://ecommercefastlane.com/triple-whale-review/). Another third party puts Automate near $1,799 a month for a $3M brand. UNVERIFIED (written by a competitor: https://soku.ai/alternatives/triple-whale/review).
- **The credit story changed during 2026.** In March the founder announced credits: 3,000 a month on Starter, 6,000 on Advanced, packs from $250 a month, $1,000 a month for 60,000 credits, unused credits roll over, no charge for failed queries. VERIFIED as what the March 26, 2026 post says: https://www.triplewhale.com/blog/were-changing-how-we-price-ai-heres-why
- By August the help centre no longer says "credits". It says "Moby usage", measured against Triple Whale's LLM cost, with an allowance "sized to your plan and GMV". No number is published. VERIFIED: https://kb.triplewhale.com/en/articles/14040778-moby-usage-faqs
- The old credits FAQ page now returns "that page doesn't exist". VERIFIED (I opened it): https://kb.triplewhale.com/en/articles/13440856-faqs-triple-whale-credits
- Does rollover still apply under "Moby usage"? UNVERIFIED. One third party says no (https://getkanal.com/blog/triple-whale-pricing).
- A wrong answer still costs usage: "credits are still consumed because the computational work still happened." VERIFIED, March blog post.

### Limits
- A banner at 80% of the month's allowance. At 100% Moby "pauses cleanly" until you top up. No surprise bill. Scheduled Automations draw from the same allowance. VERIFIED: https://kb.triplewhale.com/en/articles/14040778-moby-usage-faqs
- Top-up price is not published. Automate gets a "preferred" rate. VERIFIED that it is unpublished (plans page and usage FAQ).
- No cost estimate before a question runs. "On the roadmap" as of March. VERIFIED, March blog post. Whether it has shipped since: UNVERIFIED.
- The Triple Whale MCP (what Claude uses here) is read only. It "does not mutate or act on anything". VERIFIED: https://kb.triplewhale.com/en/articles/15656798-triple-whale-mcp
- Agencies get a Partner Platform: one login, many client brands, the client approves access. VERIFIED: https://kb.triplewhale.com/en/articles/14826209-why-connect-your-agency-partners-through-the-triple-whale-partner-platform
- Can Moby chat answer one question across several client brands at once? UNVERIFIED. (The MCP can blend stores marked "combinable". VERIFIED from the MCP's own instructions in this session. That is the MCP, not Moby chat.)
- I&G's plan does not include the MCP at all (from our own notes). So plan gating is real for us.

## 2. What people praise and complain about

Evidence here is thin. Reddit blocked my reader. The Shopify App Store review page returned 404. I did not find X posts. So this is Trustpilot, review blogs and Triple Whale's own pages.

### Praise
- "Especially the AI data functionalities help us a lot." A 5 star Trustpilot review, Nov 18, 2026, says it replaces a data analyst. VERIFIED (read through a page summariser): https://www.trustpilot.com/review/triplewhale.com
- A 5 star review, Sep 30, 2026, says to "lean into Moby" because chat is faster than dashboards. VERIFIED (same way), same page.
- Origin's team says questions that "took 30 minutes now take five". UNVERIFIED (vendor case study quoted by a reviewer): https://ecommercefastlane.com/triple-whale-review/
- True Classic reports a 36% lift in Meta ROAS after handing Meta buying to Moby. UNVERIFIED (vendor reported, one big brand with heavy onboarding help), same review.
- Agency quote on the pricing page: Moby Media Buyer lets "our team stay focused on strategy while execution happens". VERIFIED that the quote is on the page (it is marketing): https://www.triplewhale.com/pricing

### Complaints
- **Wrong data.** "The data itself is faulty a lot of the time" (1 star, Oct 20, 2026). "Always making mistakes and making you make decisions on wrong data" (1 star, Oct 19, 2026). Both say a general AI tool did better. VERIFIED (page summariser): https://www.trustpilot.com/review/triplewhale.com
- **Price and lock-in.** "$300 a month and we can't even have..." (1 star, Nov 9, 2026, says Claude could replace it). "They continued billing me $1,500 per month" (1 star, Sep 19, 2026). VERIFIED (same way), same page.
- **Trustpilot overall:** 3.3 of 5 from 79 reviews. 44% five star, 49% one star. Almost nothing in the middle. VERIFIED (same way).
- **Hidden allowance.** "No published unit, no published quantity per band and no published top-up rate", and you are locked in for 12 months. UNVERIFIED as a user complaint (it is a competitor's page), but the facts in it match the help centre: https://soku.ai/alternatives/triple-whale/review
- **Few people use the actions yet.** The same competitor page says Triple Whale's own counters show "actions taken" as the smallest number. UNVERIFIED.
- **Pays for wrong answers, no cost preview.** Triple Whale says so itself. VERIFIED: https://www.triplewhale.com/blog/were-changing-how-we-price-ai-heres-why
- **Slow or long answers from Moby:** I found no source either way. UNVERIFIED. Do not claim it.
- G2 shows 4.5 of 5 from 482 reviews, with complaints about slow loading on big data and numbers that differ from the ad platforms. UNVERIFIED (search summary only): https://www.g2.com/products/triple-whale/reviews

## 3. Side by side

Locus facts come from `account-health/CLAUDE.md` and `account-health/worker/src/strategist.js` (read today).

### What Locus does that Moby does not
- **Reads the team's Slack.** Every message in each brand's client and internal channel is indexed, back 365 days, and the last 14 days go into every answer. Moby in Slack answers questions. Nothing says it reads the channel history. (Moby side: VERIFIED absent from docs, not proven absent from product.)
- **Reads and writes Asana and Drive.** Tasks, comments, done ticks, file copies and shares, each on an approve card. Moby has no listed Asana or Drive action. VERIFIED absent from the actions library.
- **Knows the creative pipeline.** Briefs, angles, the production board, the calendar, creator pages. Tools in strategist.js: `create_brief`, `fill_brief`, `draft_from_thread`, `create_angles`, `studio_batch`, `add_date`, `make_asana_tasks`, `edit_creator_page`.
- **Client reports and the client's "what we changed" page.** `draft_report`, the Change Log with a plain `client_why` line. Moby makes reports for the brand's own team. Client facing agency reports: nothing listed.
- **Agency view.** One strategist across every brand, with per brand goals and the agency's own rules (ad set first, wait windows, Triple Whale numbers only). Moby has the Partner login, but cross brand chat is UNVERIFIED.
- **Safer writes.** Locus re-reads the object before it applies and refuses if anything moved. Budget jumps over 50% need an extra flag. A real undo for 24 hours puts back the saved before-state. Every write logs who tapped approve. Moby: undo is a chat request, and some actions can run with no approval at all (both VERIFIED above).
- **Klaviyo flows.** Locus can set a flow live, manual or draft, and schedule or cancel a campaign. Locus never sends at once. Moby lists one Klaviyo action (create a campaign), and it can send immediately.
- **Shows the cost of each answer.** "$0.61 · Opus 5.5 · 9 steps · 53s" under the answer. Moby shows a monthly percentage bar, not a per answer cost. VERIFIED (usage FAQ).
- **Nightly memory from Slack.** Facts per brand, replaced by topic, expiring by date. Moby has saved context you give it. Automatic learning from team chat: not documented.

Honest limits on the Locus side: the Meta write code was built on mocks (CLAUDE.md, 2026-10-09 entry). Our call notes since then show many live writes, so it works in practice, but I did not re-test it today.

### What Moby does that Locus does not
- **Creates campaigns and ad sets in Meta.** Locus cannot create a campaign (our notes: "Locus cannot create campaigns"). Locus can duplicate an ad set and create an ad.
- **Deep Google Ads work.** Keywords, search ads, Performance Max, bidding, conversions. Locus Google writes are pause, resume and budget only.
- **Shopify changes.** Discount codes, product copy, prices, landing pages published to the store.
- **Replies to and hides ad comments.**
- **Runs with no human tap**, if the account allows it. Locus always waits for a tap. (This is a choice, not a gap. Cole: Locus suggests, a person approves.)
- **Its own measurement.** The pixel, multi-touch attribution, and on Enterprise MMM and lift tests. Locus borrows Triple Whale's numbers.
- **Peer benchmarks** from thousands of brands, and retail data.
- **Any question over raw data** by writing SQL on the fly. Locus answers from its own views and routes.
- **Audience segments** built and synced to ad and email platforms.
- **Model picker** on Automate.
- **Sells itself.** Self serve sign up, free plan, mobile app, SOC 2. Locus is Mobius only today.

### What both do
- Chat about the brand's numbers in plain English, in the app and in Slack.
- Approve card before a change in Meta: pause, turn on, budget.
- Google budget and status changes.
- Klaviyo campaign draft and schedule.
- Scheduled questions and recurring reports (Locus: `schedule_question`. Moby: Automations).
- A log of every change.
- Make ad images.
- Remember goals and preferences between chats.
- Read only Triple Whale data from an outside AI tool (both of us use the same MCP).

## 4. Ten test questions

Ask both the same question, same brand, same minute. Numbers in the sample answers are made up. They show the shape only. Each sample is under 60 words.

1. **"How did we do yesterday?"**
   Win: "Fine. $4,210 sales, $1,380 ad spend, MER 3.05 against your 2.5 goal. New customers 41 at $34 each. Email brought 22% of sales. Nothing needs you today."

2. **"Which ad should I turn off?"**
   Win: "One. 'UGC 237' spent $96 with no sales in 5 days, 3x your $25 goal, and its ad set is still fine without it. Turn it off?" Then one approve button.

3. **"Can I spend more this week?"**
   Win: "Yes, on one campaign. Early Black Friday ran 3.4x for 3 days at $300 a day. Raise it to $375. Leave the rest. Raise it?" Then one approve button.

4. **"Why did sales drop Tuesday?"**
   Win: "Traffic held, checkout did not. Cart to order fell from 31% to 22% from 2pm. The discount code expired at 2pm. Ads were normal. Fix: extend the code." Names the cause, not five maybes.

5. **"What did the client ask for this week, and is it done?"**
   Win: "Three asks in #dartee. New banner date: done Monday. Bundle ad: in edit, due Thursday. VIP page: not started, no owner. Want an Asana task for the VIP page?" (Moby likely cannot answer this at all.)

6. **"Are we making money on new customers?"**
   Win: "Barely. New customer MER is 1.6 this month. Break-even is 1.5. Meta brings them at $41, your limit is $47. Google is over at $58." States the break-even line it used.

7. **"Is my email doing its job?"**
   Win: "Flows yes, campaigns no. Flows made $6,100 this month. Welcome is 60% of that. You sent 2 campaigns, last year 6. Nothing is scheduled for Black Friday week. Draft one?"

8. **"Which three ads are carrying the account?"**
   Win: Three names, each with spend, sales, cost per sale and its job (opener or closer). One line each. No fourth item, no intro.

9. **"Pause everything that says 'ends Nov 16'."**
   Win: "Found 8 ads with that text, all in Early Black Friday. Spend $212 a day together. Pause all 8?" One approve button, then "Done. Undo is here for 24 hours."

10. **"Something you can't know: what's our return rate on the new polo?"**
    Win: "I can't see returns for that product. Shopify refunds are not connected. Connect them in Brand settings, or tell me the number and I will use it." No guess, no essay.

Scoring per question, 1 point each: right number (checked by hand in Shopify, Meta and Triple Whale), answer first, 60 words or less, under the time limit, and a working action where one fits.

## 5. What "100 times better, without over-explaining" should mean

"100 times" cannot be measured as one number. Use five numbers. Win all five and the claim is fair.

### Where Locus is today (VERIFIED, D1 `strat_run`, Oct 25 to Nov 24, 170 answers)
- Middle answer takes 29.7 seconds. One in ten takes over 81 seconds.
- Middle answer costs $0.28. One in ten costs over $0.52.
- Zero errors logged. One stopped by the user.
- Middle answer writes 1,829 output tokens. That count includes thinking and tool calls, so it is not the length of what Cole reads. Answer length is not stored. NOT VERIFIED.

### Where Moby is today
- Time to answer, answer length, share of right numbers: NOT MEASURED. Nobody has run the test.

### The targets
1. **Length.** Default answer is 60 words or less. Nine in ten answers under 90 words. No headings, no tables, unless asked. Needs a new column: store the word count of the final answer.
2. **Time.** First words on screen in 3 seconds. Simple question ("how did we do yesterday") done in 10 seconds. Anything multi step done in 45 seconds. Today's middle is 30 seconds, so simple questions need a fast path.
3. **Right numbers.** Keep a set of 50 questions with answers checked by hand. Every number within 1% of the source. Target 49 of 50. Any wrong number is a bug, not a style issue. If the data is missing, the answer says so (question 10).
4. **An action.** When the answer is "do something", it ends with one approve card. Target: 8 in 10 of those answers carry a card. Two taps from question to done. Undo works for 24 hours.
5. **No follow-up needed.** Under 1 in 5 answers get a "what do you mean" or "shorter" reply from the person. Count replies in the same thread within 5 minutes.

### The head to head
- Run the ten questions in section 4 on both, on three brands. That is 30 rounds.
- Locus should win 27 of 30 on the five point score.
- Record Moby's seconds and word counts while doing it. That gives the first real Moby numbers.

### What it costs to run the test
- Needs a Moby chat login on at least three brands. I&G's plan may not have it.
- Each Moby question draws from that brand's usage allowance. Thirty questions is small, but it is not free.
- Actions on the Moby side need the Automate plan. If our brands are on Foundation, questions 2, 3 and 9 can only be scored on the recommendation, not the action. Which plan each brand is on: NOT VERIFIED.

## What I could not verify

- Any Reddit or X complaint. Reddit blocked the reader. No X posts found.
- Shopify App Store reviews (page 404).
- Dollar prices for Foundation and Automate, and the size of the Moby allowance. Not published.
- Whether credits and rollover from the March post still apply.
- Whether Moby Agents are being retired.
- Moby's real speed, answer length and accuracy. No test run.
- Whether Moby chat can answer across several client brands.
- The triplewhale.com/moby-agents page (not read).
- Trustpilot, review blogs and third party pages were read through a summariser, not line by line.
