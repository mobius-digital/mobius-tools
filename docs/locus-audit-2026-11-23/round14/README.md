# Round 14, the short version (2026-11-25)

Read only. Nothing was built, bought, posted or changed. Never commit this file (the repo is public).

## 1. The answer in ten lines

1. Is it finished? The research is. All seven round 14 files are complete and each was fact checked by a second pass. This page was the one missing piece. Why the run showed "stopped": I cannot see that from here. NOT VERIFIED.
2. Nothing from round 14 is built yet. Round 14 was reading and design, not testing. The next step is building, not more research.
3. What we learned: old Locus runs 72 automatic rules. 19 are real product, 34 become ready-made automations a customer can switch on and change, 13 are personal to Mobius, 6 are dead.
4. Your "minimum on every launched ad" was never in the code. It is a habit done by hand. Only the reminder to take it off is built.
5. Pricing: keep one price per edition (Brand $299, Agency $499 with 5 brands, then $79 each). Do not build three tiers yet. Meter only AI that makes things.
6. Pulling a number should be free, and can be: about 38% of questions are plain lookups that a tiny router plus a fixed query can answer for a thirtieth of a cent.
7. Slack becomes optional. Everything lands in the app first; Slack is one of the places a person can choose.
8. Do not sell it as Locus or "Locus by Mobius". Both words are registered by bigger companies in our field. Pick: Halftwist.
9. Fixed costs, as you said today: no special "agency fee". Line items, your own categories, any schedule. The code today cannot do that (detail in section 2).
10. This week: nothing goes live during the sale. Building starts Tuesday Dec 1. The full top-to-bottom audit belongs after the new screens run on real data: I propose the week of Dec 7, before old Locus retires on Dec 15.

How to read marks: VERIFIED = read today, with file:line or URL. "VERIFIED in the topic file" = that file's second pass checked it today; I did not check it again. NOT VERIFIED = nobody confirmed it.
Short names: AH = `account-health/worker/src`, PW = `profit/worker/src`, v5 = `profit/v5`.

## 2. Your questions from today

**What is done, what is not.**
- Done: 14 rounds of read-only research. The new screens (v5): 99 of 113 pages built. VERIFIED, v5/STATUS.md:7.
- Not done: v5 has only been checked on sample data. "Real mode has not been run against the live workers, and no route that writes was ever called." VERIFIED, v5/STATUS.md:3-5.
- Not done: no sign-up, no customer accounts, no billing, nothing from this round.
- Are we testing more? Not in round 14. The next test is v5 on live data, read only, on Dec 1 to 4.
- Is this the final round? Yes, for research. I would not run a round 15.

**Card pop-ups.** Your guess is right as far as I can read. In v5 a card opens a sheet, and the sheet differs by card kind (a production card sheet, a "what works" finding sheet). Today they are read only or link to old Locus. VERIFIED in text, v5/STATUS.md:204-212. NOT VERIFIED by eye: I did not open them in a browser.

**Fixed costs.**
- Today: six fixed categories, one of them "Agency fees". VERIFIED, PW/expenses.js:8 and :69. A category not on the list is saved as "other". VERIFIED, PW/expenses.js:176.
- Today: five schedules only: every month, one time, % of revenue, % of ad spend, per order. VERIFIED, PW/expenses.js:74-78. No daily, weekly, quarterly, yearly or custom.
- Recommend: categories become a list each customer owns (starts with Software, Team, Contractors, Marketing, Rent, Other; add, rename or delete). "Agency fee" stops being a built-in word. It is a line someone types if they have one.
- Recommend: schedule per line: daily, weekly, monthly, quarterly, yearly, one time, or every N days. Each with a start and an optional end. The % and per-order kinds stay as they are.
- This closes the open question in round 13 ("should a client see net profit after the agency fee"): there is no separate agency line to show or hide. Not built. It ships with the Costs page after Dec 1. expenses.js is not one of the seven frozen files.

## 3. One section per topic

### Rules (rules-inventory.md)
- Found: 72 automatic rules. 19 keep, 34 become templates, 13 personal to Mobius, 6 remove. VERIFIED in the topic file (recounted).
- Found: 15 switches have no screen at all, so only an engineer can turn them off. The daily plan, the 4-hour chase and the 5am DM are in that group. VERIFIED in the topic file.
- Found: ads approve themselves after 24 hours of silence, with your name in the note (AH/checkin.js:773-783). An open call is finished for you at noon. Every client-channel message is stored with no end date.
- Recommend: the 34 templates collapse into six recipes. All start OFF for a new customer. Delete the 6 dead ones on Dec 1.
- Not verified: every "last 30 days" count (127 minimum changes, 1,096 Slack posts). Whether the 5-minute timer is firing today.

### Automations (automations.md)
- Found: the rules are hard coded with small dials. Locus already has three small rule builders (alerts, scheduled questions, dashboard schedules) but no one place to see or change them.
- Recommend: one feature. One sentence per rule: When, If, Do, Tell. Pick a template, change the underlined words. No boxes and arrows.
- Recommend: each person chooses how it reaches them (home list, bell, Slack DM, email, morning read), including "only if missing". Reports, reminders and the AI creative check are the same engine.
- Size: about 34 working days in 8 stages. The first 13 days remove most of the Slack noise. NOT VERIFIED: every day estimate is a judgement.
- Not verified: cost of one creative check, which email numbers are stored per day, the 5-minute timer.

### Product shape (product-shape.md)
- Found: the product is five things: the numbers, ad suggestions with one-tap apply and undo, the creative pipeline with review, reports and shared links, the assistant.
- Found: 27 places where something of yours is wired in as the product. The six that matter: your Gmail as sender, the Google account that acts as you, your Slack token, your Asana token, your Stripe, one Meta token for every client. VERIFIED in the topic file.
- Recommend: day one must work with no Triple Whale, no Slack, no Asana and no call with you. First value inside 10 minutes. Not possible today: no sign-up, no customer accounts.
- Recommend: five kinds of people (owner, admin, member, client login, guest) plus two switches (can apply ad changes, can see money). Bill per brand, never per person. v5 knows three roles today.
- Not verified: where Day check, Leaks, Drops and the brand voice pages went in v5. The 10-minute target is a design goal, not a measurement.

### Assistant (assistant-role.md)
- Found: 328 questions cost $107.04, Oct 9 to Nov 24. Every one ran the biggest model. 205 came from Slack. VERIFIED in the topic file (live read-only count).
- Found: about 126 of them (38%) were plain lookups that cost $35.71. The grouping is one reader's estimate, good to about 5 points. NOT VERIFIED by a second reader.
- Recommend: a tiny router model plus 25 fixed queries answers lookups for about $0.0003 each, in under 2 seconds. The big model is kept for judgement. NOT VERIFIED until built.
- Recommend: one tap rule. Reading is free. Anything that changes an ad account, store or email tool needs one tap. Anything that reaches a client, moves money or changes access is never the assistant's.
- Recommend: let customers connect their own Claude or ChatGPT. Their plan pays for the thinking. Every change comes back as a card that needs a tap inside the app. Ships after per-person sign-in.

### Tiers (tiers.md)
- Found: a brand cost us $0.16 to $82.54 of AI in October; the middle brand $30.54. November is far lower. Hosting is about $5 a month in total. VERIFIED in the topic file (live read).
- Found: the swing is AI that makes things (79% of October). The cost nobody wrote down is people time: a free setup is 3 to 6 hours.
- Recommend: one price per edition. One AI pool for making things: $30 on Brand, $10 a brand pooled on Agency (round 13 said $20). Top-up $30 for $20 of use.
- Margin: light use 80% to 90%. Heavy 10-brand agency 52% today, about 64% after the assistant fixes. NOT VERIFIED: the "after" number.
- Not verified: Triple Whale, Varos and Whatagraph prices. The real Cloudflare bill. What anyone will pay.

### Names (names.md)
- Found: LOCUS is a registered US mark for analytics software, owned by a company IKEA's owner bought. locus.com, .app and .io are taken. VERIFIED in the topic file (tsdr.uspto.gov/statusview/rn7519080).
- Found: MOBIUS is registered by Tinuiti, a large ad agency, for advertising analytics (reg 7868239). So "Locus by Mobius" carries two problems.
- Recommend: Halftwist. A Mobius strip is a band joined with a half twist. halftwist.app and halftwist.io were free today; no US software mark. Second: Confocal. Third: Onefold.
- Found: v5 already has one name setting (v5/config.js:4), but about 42 lines in 22 files still type "Locus" into screen text.
- Not verified: any sale price. Other countries, Google Play, social handles. This is a first screen, not a lawyer's search.

### Cloudflare move (cloudflare-move.md)
- Found: both live sites serve the whole repo to anyone: worker source, client notes, the account id. Four such addresses answered 200 today. VERIFIED in the topic file.
- Recommend: Cloudflare Pages, two small projects, uploading only the app's own files. Addresses stay the same, so no link, button or sign-in changes.
- Recommend: two DNS records change. Mail is untouched. Rollback is one step until the repos go private.
- Plan: build and test on a test address Dec 1, switch, then make the repos private a week later.
- Not verified: whether report links keep their `?t=` on Pages (test number one), certificate wait time, whether the existing Cloudflare key covers Pages.

## 4. Where the topics collide, and one answer for each

1. **Three tiers or one price.** You asked for three tiers. automations.md and product-shape.md each drew three. tiers.md says one price. **Answer: one price per edition now.** Our cost does not differ enough between customers to fence. Store the limits as settings on the customer's account, so a third tier later is a preset, not a rebuild. Your call; this goes against what you first asked.
2. **Tiers fence automations.** automations.md limits how many run (10, 50, no limit). tiers.md says no limit. **Answer: no limit on automations or runs.** A rule with no AI step costs us nothing. A step that uses AI draws from the one pool.
3. **Free lookups change the AI allowance.** tiers.md priced every question at $0.30 and set a fair-use line. assistant-role.md takes 38% of questions off the meter. **Answer: lookups are free and uncounted on every plan. The fair-use line counts only judgement questions. Past it the quick model answers. Redo the margin table after the lookup path has run for a week.**
4. **One pool, two sizes.** Round 13 said $20 a brand on Agency; tiers.md says $10. **Answer: $10.** At $20 a heavy agency month drops to 40% margin.
5. **Product shape decides which rules are templates.** Three files list templates: 34, 25 and 10. **Answer: one list. The 25 in automations.md are the launch gallery. The 13 personal rules stay inside the Mobius account only. Everything is off for a new customer. The client daily update turns on only after the customer picks where it lands.**
6. **The 24-hour auto-approve.** rules-inventory.md says remove it. automations.md says make it a template. **Answer: off by default, and it can never approve a card with an open flag from the creative check.**
7. **Who may change spend with no tap.** assistant-role.md allows a person's own typed pause or small budget change if the owner turns that on. automations.md allows an automation to act alone only to stop spend. **Answer: both, as written. A person who typed it: owner switch, off by default. An automation: stop-spend only, owner switch per automation. A customer's own Claude or ChatGPT: never.** Mobius keeps what it has today.
8. **The morning AI read.** rules-inventory.md wants it on the top tier. There is no top tier. **Answer: it stays in the base plan, switched on per brand, with the $5 a day stop already in code (AH/buyerai.js:36). tiers.md already counted it at $6 a brand.**
9. **Customer's own Claude: which plans.** assistant-role.md says "propose changes" from the middle tier up. **Answer: read and propose on every plan.** A proposal is a card that waits for a tap; it costs us a database read.
10. **The feature's name.** automations.md picks "Routines". The other files, and you, say "Automations". **Answer: Automations.** It is your word and the word buyers already know. Motion already uses "routines" for a narrower thing.
11. **The same table designed twice.** Both automations.md and assistant-role.md design a "notice" table for the home list and bell. **Answer: build it once, in automations stage 1.**
12. **Name and hosting.** The Cloudflare move keeps today's two addresses. The new name needs its own domain. **Answer: do the move now as planned. When the name is chosen, put that domain's DNS on Cloudflare from day one. Before any rename, the v5 build makes its 42 typed "Locus" lines read the one setting.**
13. **"After Dec 1" is not safe for everything.** Three files say work can start Dec 1. But the Black Friday check-in runs to Dec 4 (AH/standing.js, dates verified in rules-inventory.md) and Dartee's sale runs to Dec 4. **Answer: the seven frozen files stay frozen through Dec 4. Work that does not touch them starts Dec 1. The Locus address switches to Cloudflare on Dec 5, not Dec 2.**

## 5. Decisions for you (yes or no), most important first

1. No live deploys, DNS or workflow changes Nov 26 to Nov 30, and the seven files stay frozen through Dec 4 (not Dec 1)? **Yes.**
2. One price per edition (Brand $299; Agency $499 with 5 brands, then $79 each), no three tiers until about ten paying customers? **Yes.**
3. Lookups free and unlimited; judgement questions never billed and never stopped (quick model past a fair-use line); one pool for AI that makes things: $30 Brand, $10 a brand on Agency, top-up $30 for $20? **Yes.**
4. Slack is optional for customers and nothing may land only in Slack? (This replaces your Sept 7 "I want both" rule.) **Yes.**
5. The tap rule: one tap for anything that changes an ad account, store or email tool; an automation acts alone only to stop spend, when you switch that on for that one automation; Mobius keeps direct apply for itself? **Yes.**
6. Remove the 24-hour silent auto-approve as a default, and never approve a card with an open checker flag? **Yes.**
7. Automations ship with every template OFF for a new customer, and the 13 personal rules stay Mobius only? **Yes.**
8. Sell under a new name, not Locus and not anything with Mobius in it, and take Halftwist to a trademark lawyer? **Yes.** (Registering halftwist.app and halftwist.io is your purchase. They were free today and may not stay free.)
9. Stop storing Slack channel messages unless a customer turns it on per channel with a stated time limit, and stop the assistant answering in client channels? **Yes.**
10. Fixed costs: drop the built-in "Agency fees" category, let each customer own its categories, and allow daily, weekly, monthly, quarterly, yearly, one time or every N days? **Yes.** (This is what you said today.)
11. Move the screens to Cloudflare Pages: build and test Dec 1 and 2, switch the tools address Dec 2, the Locus address Dec 5, repos private a week after? **Yes.**
12. Customers may connect their own Claude or ChatGPT on every plan, read and propose only, once each person has their own expiring key? **Yes.**
13. Version one leaves out Studio and Social, and keeps New client billing, the services agreement, the team scorecard, Supply and the Ledger inside the Mobius account only? **Yes.**
14. The feature is called "Automations" (not "Routines")? **Yes.**
15. On Dec 1, ship the three small fixes (close the assistant's SQL gate on key tables, move nine small AI calls to the model that costs a tenth, delete the six dead rules)? **Yes.**

Smaller decisions left in the topic files, none blocking this week: five kinds of people plus two switches (product-shape.md 8), free setup review for Brand customers only with a consent box (tiers.md 8 to 11), whether the Asana mirror is offered to customers (rules-inventory.md 9), teammates building automations (automations.md 7), calculators back in the menu (product-shape.md 14).

## 6. Build order for the next 7 days

The seven frozen files: `desk.js`, `buyer.js`, `season.js`, `standing.js`, `standingimg.js`, `buyerlist.js`, `metawrite.js`. No edit to any of them through Dec 4.

**Wed Nov 25 (today).** Nothing ships. You answer section 5. If you say yes to 8, you register the two domains.

**Thu Nov 26 to Mon Nov 30 (the sale).** No worker deploy, no DNS, no workflow, no repo setting. Safe work only, none of it live:
1. The v5 build keeps going in its own folder (not from this session).
2. Write, do not ship: the fixed-cost change, the new tables for automations, the 25 fixed lookup queries.
3. Read-only checks that settle open questions: is the 5-minute timer firing; does the existing Cloudflare key cover Pages; what the real Cloudflare bill is (your click: dash.cloudflare.com, Billing).

**Tue Dec 1.**
1. The three small fixes from decision 15. None touches a frozen file. VERIFIED in round12/PLAN.md line 28 (the SQL gate is marked "BF: no"); the other two are from assistant-role.md and rules-inventory.md.
2. Cloudflare: create the two Pages projects, open the deploy job as a pull request, run it to the test address, run the 14-point checklist. The live sites are not involved.
3. Lower the time-to-live on the two DNS records to 5 minutes (your click).
4. v5 on live data, read only, page by page.

**Wed Dec 2.**
1. Switch the tools address to Cloudflare at a quiet hour. Run the checklist again. Rollback is one record.
2. Start automations stage 1 (the tables, the runner, the run log) and the free lookup path. Neither touches a frozen file.
3. Start the Costs page with your categories and schedules.

**Just past the 7 days, so you can see where it goes.** Dec 5: switch the Locus address; add the event lines in the four frozen files (automations stage 0). Week of Dec 7: the full top-to-bottom audit of v5 on live data, every page, every button, phone and desktop, each kind of login. Dec 12 or so: repos private. Dec 15: old Locus retires (v5/config.js:70, VERIFIED today, says "to Dec 15").

## What I did and did not check myself

- Read in full today: all seven round 14 files, round13/costs.md, round13/infrastructure.md, the top of round12/PLAN.md.
- Checked in code today: PW/expenses.js (categories and schedules), v5/STATUS.md lines 3 to 7 and 204 to 212, v5/config.js line 70.
- Not re-checked by me: every other number above. Each comes from its topic file, where a second pass tagged it the same day.
- The dates in section 6 and "week of Dec 7" for the full audit are my proposal. Nothing is scheduled.
- Why the earlier run showed "stopped" is not visible from inside this step.
