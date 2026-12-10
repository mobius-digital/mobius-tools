# Round 14: plan tiers

Date: 2026-11-25. Design only. Nothing was built, bought, posted or changed. Never commit this file (public repo).

## The answer in six lines

1. **Do not build three tiers per edition now. Keep one price per edition: Brand $299, Agency $499 with 5 brands then $79 each.**
2. Reason: our cost does not differ enough between customers to need tiers. A brand cost us between $0 and $83 of AI in a month, and the Cloudflare plan is $5 a month for everything. The big cost is people time (setup and support), and tiers do not fence that.
3. Fence only the one thing that can run away: AI that makes something (Studio images, research runs, creative checks, AI steps in an automation). One pool, one bar, one top-up. $30 a month on Brand. $10 a brand on Agency, pooled (round 13 proposed $20, which is a quarter of the $79 a brand pays).
4. Questions and data are never billed and never stopped. Past a fair-use line the assistant answers on the quick model. That keeps your rule: pulling data does not cost money per question.
5. The fact check changed three things you would act on: Stripe takes 3.6% plus 30 cents on a subscription, not 2.9%; a heavy 10-brand agency makes 52% margin, not 56%; and the "$0.58 research run" was really an onboarding website pre-fill, so a research run has no measured cost yet.
6. Keep "Agency Pro" ($999, 10 brands, own domain) in the drawer. The limits are columns on the org row, so a third tier later is a preset, not a rebuild. Add it when three customers ask for the same thing.

Marks: VERIFIED = read with file:line or URL. NOT VERIFIED = an estimate or second hand. "[Checked: ...]" = re-checked against the source in the second pass on 2026-11-25. Competitor pages were read through a fetch tool that summarises the page, not by eye.

---

## 1. What a customer really costs us

### Measured

| What | Number | Mark |
|---|---|---|
| AI per brand, October (9 brands) | $0.16 to $82.54 a brand. Middle brand $30.54. Total $271.85 plus $24.72 not tied to a brand | VERIFIED, `GET /api/agency/economics?month=2026-10`. [Checked: VERIFIED. Re-pulled and re-added every row.] |
| Where October went | Studio $213.52 (79%), assistant $51.06, tagging $2.96, ideas bot $3.96, client questions $0.36 | [Checked: VERIFIED. Each column summed by hand from the same call.] |
| AI per brand, Nov 1 to 25 (10 brands) | $0.02 to $8.99 a brand. Total $36.95 plus $6.63 not tied to a brand. Studio fell to $9.36 | [Checked: VERIFIED, same route, month 2026-11. The reason given before (the team makes images in ChatGPT now) is NOT VERIFIED from this data.] |
| The morning account read | $44.06 for 213 reads, Nov 1 to 25. $0.21 a read, about $6 a brand a month when it runs daily. Today: $1.87 for 10 brands. A $5 a day stop is already built | [Checked: VERIFIED, `GET /api/buyer-list/ai/spend` (month.usd 44.0639, calls 213, today 1.8707, cap 5). Not inside the rows above.] |
| One assistant answer | Median $0.26 logged. Real cost about 14% higher (about $0.30) because the cost line under-prices the 1 hour cache | [Checked: VERIFIED in round13/ai-audit.md lines 339 to 357. $48 over $42.09 is 1.14. Not re-run against the live table.] |
| One Studio image | $0.25, $0.31 or $0.42 by shape | [Checked: VERIFIED, AH/stratmake.js:48.] |
| One research run | No measured cost | [Checked: CORRECTED. The $0.58 at profit/CLAUDE.md:1148 is the new-client "pre-fill" (reading a website to fill the onboarding form), not a research run. One sample, from 2026-10-02.] |
| Video reading | Gemini 3.5 Flash-Lite, each video watched once | [Checked: VERIFIED, AH/ideas.js:12 and :80.] Cost per video is an estimate in the code notes (about half a cent for 60 seconds). NOT VERIFIED on a bill |
| Hosting, database, files, syncs | $5 a month is Cloudflare's minimum for the paid Workers plan, with 10 million requests included | [Checked: VERIFIED for the plan price, https://developers.cloudflare.com/workers/platform/pricing/. The real Cloudflare bill is still NOT VERIFIED.] |

Not measured: the leak finder (`aiSpend:leaks`, AH/leakctx.js:26, [Checked: VERIFIED that the counter exists]), the nightly memory pass, the daily briefs, research runs in the profit worker. I expect them to be small. NOT VERIFIED.

### What that means

- The heaviest brand cost $82.54 in a month. That is 28% of $299 and 104% of $79. So the only place cost can beat price is an extra agency brand in a heavy Studio month. One cap fixes that.
- AI that answers is cheap per brand and flat. AI that makes things is where the swing is: 79% of October.
- Questions are the second risk, only because each costs $0.26 to $0.30 today. The round 13 audit has the fixes. With them a lookup should cost about a third. NOT VERIFIED until the eval is run.
- The cost nobody has written down is people time. A free setup is 3 to 6 hours of a person. At the one teammate rate on file ($3,000 a month for 160 hours, about $19 an hour, VERIFIED in the economics call) that is $56 to $113, which is 3 to 6 months of a light customer's AI and hosting.

---

## 2. What the others charge today

| Tool | What the page says | Their meter | Mark |
|---|---|---|---|
| Motion | Starter $999 a month up to $50k monthly ad spend, unlimited seats and ad accounts, MCP access included. Pro and Growth say "Let's chat" | Ad spend | [Checked: VERIFIED, https://motionapp.com/pricing] |
| Northbeam | Starter from $1,500 a month, month to month. Professional from $3,500, yearly term. Price depends on pageviews | Data volume | [Checked: VERIFIED, https://www.northbeam.io/pricing] |
| Polar Analytics | Own page shows no numbers. Shopify listing: Core from $750 a month, by store revenue, Polar MCP included | Store revenue | [Checked: VERIFIED for the Shopify listing, https://apps.shopify.com/polar-analytics. "Unlimited users" was not on the listing today: NOT VERIFIED.] |
| AgencyAnalytics | ONE plan. Core, $20 a client a month, paid yearly. White label, custom domain, AI, MCP access and unlimited staff and client users all included. Add-ons: AI Tracker $20.83 per 250 credits, Rank Tracker $41.67 per 500 keywords. 14 day trial, no card | Clients, plus two metered add-ons | [Checked: VERIFIED, https://agencyanalytics.com/pricing. Added: MCP access is in the base plan. No monthly-billed price is shown.] |
| Whatagraph | Max from EUR 699 a month paid yearly, from 50 source credits. AI use has three levels with no price shown. Custom report domain only on Prime, as an add-on | Data sources, plus AI levels | First pass only, https://whatagraph.com/pricing. Not re-checked |
| Atria | Paid yearly: Core $129 (5 seats, 5 ad accounts, 3 brands, 4,000 credits), Plus $343 (8, 10, 8, 10,000), Business $959 (15 seats, unlimited, 25,000). Each has two bigger credit levels. Extra seat $20. On Core, MCP calls past 600 a month cost 1 credit each. On Plus and Business MCP calls are unlimited | Seats, brands and credits | [Checked: CORRECTED, https://www.tryatria.com/pricing. Prices right. The MCP charge applies only to Core and the two solo plans, not to every plan.] |
| Foreplay | Basic $59 monthly ($49 yearly), 1 user. Workflow $175 ($149), 5 users, 1 brand. Agency $459 ($389), 10 users, 10 brands. $20 per extra user. $50 per extra brand | Seats and brands | [Checked: VERIFIED, https://www.foreplay.co/pricing. The brand counts and the $50 are for its analytics product (Lens) only.] |
| Triple Whale | Second hand only: plans priced by store revenue, Automate reported from $749 a month, AI credit packs reported from $250 | Store revenue, plus AI credits | NOT VERIFIED. The pricing page refused the fetch (403) |
| Varos | No prices published | Unknown | First pass only. Any number is NOT VERIFIED |

What to take from it:

1. Nobody in this list meters questions. They meter clients, brands, seats, ad spend, store revenue, or credits for making things.
2. The agency reporting leader has one plan with everything in it. White label, AI and MCP are not an upsell there. A tier that locks them would look stingy beside $20 a client.
3. The tools with credits are the ones that need a FAQ to explain the bill. Atria shows 13 plan and credit combinations. [Checked: CORRECTED from 15. Counted on the page: 1 + 3 + 3 + 3 + 3.]
4. A plain public price is itself a selling point. Polar and Varos show none, and Motion hides two of its three plans.
5. MCP access is in the base plan at Motion, Polar and AgencyAnalytics, and unlimited from Atria's second plan up. It is becoming normal, not a premium.

---

## 3. The recommendation: the fence for each plan

| | Brand | Agency | In the drawer: Agency Pro |
|---|---|---|---|
| Price | $299 a month | $499 a month | $999 a month. Not sold yet |
| Brands | 1. A second brand means Agency | 5 included, then $79 each | 10 included, then $69 each |
| Seats, client logins, history, export | No limit | No limit | No limit |
| Data screens and reports, fully custom | No limit | No limit | No limit |
| Questions to the assistant | Not billed, never stopped. Fair-use line 100 a month. Past it, the quick model answers | Same. Line is 60 a brand a month, pooled (300 at 5 brands) | Same |
| Automations (if this, do that; reminders; where each thing lands) | No limit on rules or runs. A step that uses AI draws from the pool | Same | Same |
| AI pool for making things | $30 a month | $10 a brand a month, pooled ($50 at 5 brands) | $15 a brand, pooled |
| What the pool buys | About 70 to 120 Studio images, or about 1,000 creative checks at the 3 cent estimate, or any mix | The same sums at $50: about 120 to 200 images | |
| AI creative check before a human | On. About 3 cents a creative from the pool | Same | Same |
| When the pool is spent | Making stops until the 1st. Owner can add $20 of use for $25. Everything else keeps working | Same | Same |
| White label | None (no clients to show it to) | Logo and colour on client pages | Own domain and own sender |
| Own-Claude door (MCP) | Yes, read only, one expiring key per person | Yes, same | Yes, same |
| Support | In-app and email, answer in one working day. Free setup help for now | Same, plus one setup call | Shared Slack channel, same day |
| Trial | 14 days from first data | 14 days from first data | |

Notes on the rows:

- **Questions.** The fair-use line is not a price and not a wall. Past the line, answers come from the quick model. For comparison, the whole Mobius team asked 149 questions in 30 days (VERIFIED, ai-audit.md line 357). [Checked: CORRECTED. "Twice that" is true only for the 5-brand pool of 300. Per brand, the team asked about 15 a month (149 over the 10 brands with any AI use in November), so 60 a brand is about four times real use and 100 on Brand is about six times. The lines are generous.] Quick-model cost per answer: about $0.05. NOT VERIFIED.
- **Automations.** A rule with no AI in it costs us nothing to run, so there is no run limit to sell. Your own rules become the starter set, switched on or off per brand. [Checked: CORRECTED, the adjustable part is now traced. Written into the code and the same for every brand: the two nudge cut-offs, 1.5 times and 1.15 times the forced spend (AH/asana-brand.js:824), and the rule itself (:820 to :835, :883 to :888). Already a setting per brand: the days before a minimum is judged, the judge days, the judge spend and the Monday post switch (:737 and :747, defaults 7 days, 7 days, $150, off). To sell it, the two cut-offs need to become settings too.]
- **Creative check.** Not built. The 3 cents is my estimate for one image or one short video read. NOT VERIFIED.
- **Research runs.** No cost per run is measured (see section 1), so I took "about 50 runs" out of the pool row. Measure one before the pricing page says a number.
- **Own-Claude door.** Give it to everyone. When a customer asks through their own Claude, their plan pays for the thinking and ours pays nothing. It must wait for a named, expiring key per person. [Checked: VERIFIED in code. Today the door accepts one shared token, or the master admin token, AH/mcp.js:57. Listed as open at round12/PLAN.md line 56.] Read only. Changes to ads still go through the approval in the app.
- **Why $10 a brand on Agency and not $20.** Round 13 proposed $20 (billing.md lines 63, 242 and 403, [Checked: VERIFIED]). In October the making cost (Studio, tagging and the ideas bot) averaged $24.50 a brand ($220.44 across 9 brands, [Checked: VERIFIED]). In November it is about $1.20 a brand ($11.87 across 10 brands). [Checked: CORRECTED from "under $6".] A $10 pool is free in a normal month and sells one or two top-ups in a heavy one. At $20 the heavy month is free to them and costs us a quarter of the $79.

### Where each customer should land

- A brand with one store: Brand, $299.
- A brand with two stores, or a freelancer with a few clients: Agency, $499.
- An agency with 6 to 10 clients: Agency, $578 to $894. This is the customer to aim the page at.
- An agency that wants its own domain on client pages: Agency today, with the own-domain switch turned on by hand by the super admin. When the third one asks, start selling Agency Pro.

---

## 4. Gross margin, light and heavy

[Checked: CORRECTED. Two changes to the first pass. (1) Stripe: cards are 2.9% plus 30 cents, VERIFIED at https://stripe.com/pricing, but a subscription also pays Stripe Billing 0.7% of what is billed (same page). The table now uses 3.6% plus 30 cents. (2) The 10-brand rows used 500 heavy questions and 100 light. The fair-use line is 60 a brand, so 10 brands is 600 heavy and 120 light. Both errors made margin look better than it is.]

What is counted: Stripe (3.6% plus 30 cents), hosting ($2 a brand light, $6 heavy, an estimate, NOT VERIFIED), the morning read ($6 a brand, measured), questions at $0.30 each, and the pool. People time is not counted.

Light = a fifth of the fair-use questions and a small bite of the pool. Heavy = every question up to the fair-use line and the whole pool spent.

| Plan | Price | Cost, light | Margin, light | Cost, heavy | Margin, heavy | Heavy, after the assistant cost fixes |
|---|---|---|---|---|---|---|
| Brand | $299 | $30 | 90% | $83 | 72% | 78% |
| Agency, 5 brands | $499 | $91 | 82% | $218 | 56% | 67% |
| Agency, 10 brands | $894 | $178 | 80% | $432 | 52% | 64% |
| The same Agency rows with a $20 pool | | | | 5 brands $268, 10 brands $532 | 46% and 40% | 57% and 53% |

The sums, so they can be checked:

- Brand light: 11.06 Stripe + 2 hosting + 6 (20 questions) + 6 read + 5 pool = 30.06. Heavy: 11.06 + 6 + 30 (100 questions) + 6 + 30 = 83.06.
- Agency 5 light: 18.26 + 10 + 18 (60 questions) + 30 + 15 = 91.26. Heavy: 18.26 + 30 + 90 (300 questions) + 30 + 50 = 218.26.
- Agency 10 light: 32.48 + 20 + 36 (120 questions) + 60 + 30 = 178.48. Heavy: 32.48 + 60 + 180 (600 questions) + 60 + 100 = 432.48.
- "After the fixes" prices a question at $0.12 instead of $0.30. NOT VERIFIED.

What the table says:

1. Light use is 80% to 90% margin on every plan. Our own November is light.
2. Heavy agency use is the thin spot, and the biggest line in it is questions at today's cost, not Studio. The round 13 assistant fixes are worth more margin than any tier would be.
3. The $20 pool takes heavy agency margin to 40% to 46%. That is why I moved it to $10.
4. A top-up at $25 for $20 of use makes $5, and Stripe takes $1.20 of that. About 15% is left. It is a safety valve, not a profit line. $30 for $20 would be fairer to us.
5. People time. One free setup at 4 hours is about $75 at the teammate rate on file. That is about 4 months of a light Brand customer's AI and hosting ($19 a month). Setup, not AI, is what to watch.

---

## 5. Why not three tiers per edition (and what it would look like)

Why not:

1. **Cost does not justify it.** Section 1. One cap does the job that six plans would.
2. **A cheaper bottom tier brings the customer who needs the most help for the least money.**
3. **A locked top tier fights the market.** White label, AI and MCP are in the base plan at AgencyAnalytics. MCP is in the base plan at Motion and Polar.
4. **Six plans with no paying customer are six guesses.**
5. **It costs nothing to wait.** Brands included, pool size and white label level are already columns on the proposed org row. [Checked: VERIFIED, round13/billing.md lines 51, 63 and 64. That table is a design, not built.] A tier is a named preset of those columns plus one Stripe price.
6. **The page still reads good, better, best.** Brand $299, Agency $499, and "more than 10 brands or your own domain: talk to us". Three columns, two prices.

If you overrule this, the least bad three-tier version is:

| | Low | Middle (the accepted price) | High |
|---|---|---|---|
| Brand | Brand Start $149: numbers, reports, rule automations. No ad changes, no Studio, $5 pool | Brand $299 | Brand Plus $449: $75 pool, same-day support |
| Agency | Agency Start $349: 3 brands, no extra brands | Agency $499, 5 brands, $79 each | Agency Pro $999: 10 brands, $69 each, own domain, shared Slack channel |

Its two problems: Agency Start at $349 lets a two-store brand skip the $499 you already accepted, and Brand Start at $149 will be compared on price alone with single-job tools (Foreplay is $59 to $175).

---

## 6. Free setup as an audit: the sales motion

The idea: setup help is free. While a Mobius person connects the accounts, they also write a one-page "what we found" (goal against actual, the leaks, what the creative check flags on live ads). The customer gets a working app and a real audit. Some will ask Mobius to run it for them. That is how the software finds full-service clients.

How it would run:

1. At sign-up, one box, not ticked: "Have a strategist set up my account and send me a written review. Free."
2. A ticked box opens a support access grant (round 13 billing.md section 5): time-limited, logged, with a banner the customer can see.
3. The person connects the accounts, checks the first data, writes the one page, sends it. The trial clock starts at first data.
4. One follow-up offer of full service. One. Then nothing unless they ask.

The risks:

| Risk | Why it is real | What to do |
|---|---|---|
| Consent | Terms that say "we process your data to run the service" do not cover "our agency team reads your account to sell you services". That is a second purpose | A separate, unticked box with plain words. Keep the tick, the date and the person. Lawyer to confirm |
| An agency's clients | An agency customer's brand data belongs to those brands. Pitching Mobius services to its clients is poaching through the product | Never. The audit offer is for Brand edition customers only. Write it into the terms: we do not contact your clients |
| Competing brands | Mobius runs brands in golf, pet and jewellery. A golf brand that signs up would have its numbers read by the team that runs its competitor's ads | Say so before the tick, or decline the review in a category Mobius already serves. The software alone is still sold to them |
| Staff access | Today the seller's staff and a master token can open every brand and there is no general audit log ([Checked: VERIFIED, round13/legal/README.md line 46, and the master token is accepted at AH/mcp.js:57]) | No audits for outsiders until the logged grant is built |
| Reuse of what was seen | What a strategist learns in one account must not turn up in another client's plan or in a benchmark | A written rule for the team. Review notes live in that customer's account only |
| Cost | 3 to 6 unpaid hours each. Ten a month is a part-time job | A cap (four a month to start) and an end date for "free". Measure how many turn into full service |
| Expectation | "Free setup" becomes "free strategist forever" | The one page says what is included and that it is one time |
| The pitch email | A sales email to a software customer needs an easy way to say stop | One offer, with an opt-out. Lawyer to confirm the rule |

It is a good motion for Brand customers and a dangerous one near agency customers. Keep the two apart from day one.

---

## 7. Decisions only the owner can make

1. Keep one price per edition and no three tiers until there are ten paying customers? Yes or no. (I say yes.)
2. Questions are never billed and never stopped, and past a fair-use line the quick model answers? Yes or no.
3. One pool for AI that makes things: $30 on Brand, $10 a brand pooled on Agency (down from the $20 in round 13)? Yes or no.
4. Raise the top-up from $25 to $30 for $20 of use? Yes or no. (At $25 about 15% is left after Stripe.)
5. Automations with no AI step are unlimited on both plans? Yes or no.
6. The own-Claude door is on every plan, read only, once each person has their own expiring key? Yes or no.
7. Hold Agency Pro back, and let the super admin switch on an own domain by hand until three customers ask? Yes or no.
8. Offer the free setup review to Brand customers only, and promise agencies in the terms that we never contact their clients? Yes or no.
9. No review without a separate unticked consent box and the logged access grant? Yes or no.
10. Decline the review (not the software) for a brand that competes with a brand Mobius runs? Yes or no.
11. Cap free setups at four a month to start? Yes or no.

---

## What is still not verified

- Triple Whale, Varos and Whatagraph prices. Triple Whale refused the fetch. The other two were not re-checked in the second pass.
- Competitor numbers were read through a summarising fetch tool, not by eye.
- The real Cloudflare bill, and hosting cost per brand at scale. $2 and $6 a brand are estimates.
- The cost of a research run, a creative check, a quick-model answer, and an answer after the round 13 fixes. None is measured.
- The leak finder, the nightly memory pass, the daily briefs and the profit worker's research runs are not in the measured AI cost.
- Whether Stripe Billing's 0.7% applies on the plan we would be on. It is the public pay-as-you-go rate.
- What anyone will pay. No price here has been tested on a buyer.
- The consent and sales-email rules. They need the lawyer.
