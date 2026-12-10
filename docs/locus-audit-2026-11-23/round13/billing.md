# Round 13: plans, billing and the owner back end

Date: 2026-11-25. Design only. No code was changed, no Stripe call was made, nothing was bought, no account was touched.

How to read the marks:
- VERIFIED = I read the line today or ran a read-only check today.
- NOT VERIFIED = from memory of how Stripe works, or from an earlier audit I did not re-check. Stripe's docs were not opened in this pass, so every Stripe behaviour below needs one read of the docs or one run in test mode before it is trusted.
- AH = account-health/worker/src.
- "The product" = Locus as sold. The sale name is not picked yet (PLAN.md question 5), so no Stripe name below has "Locus" in a lookup key.

---

## 1. The model in plain words

1. The paying customer is an org. An org is either one agency or one lone brand. The org pays, never a person and never a client.
2. A brand is one business the product runs ads and reports for: one store, its ad accounts, its goals. Only brands with status "active" count on the bill. Demo and paused brands do not.
3. Brand plan: $299 a month, one brand. A lone brand signs up and pays by itself.
4. Agency plan: $499 a month, 5 brands included. Seats are unlimited on both plans. Client logins are free.
5. Brand 6: the owner or an admin sees the price first ("$79 a month more"), taps yes, and the bill goes up by $79 from that day. Same for brand 7, 8 and so on.
6. Mobius Digital and its brands are free. The super admin puts a comp on the Mobius org with a reason. A comped org has no card, no Stripe customer and no limits.
7. If a card fails: 7 days of full use with a banner, then read-only. Data is never deleted for not paying.
8. A trial is 14 days and the clock starts when the first real data has loaded, not at sign-up.

---

## 2. Data

### What exists today (VERIFIED by read-only D1 queries today)

- No table named org, tenant, member, plan, billing, usage or audit exists. 121 tables in the live database.
- `brands` has no `org_id` or `tenant_id` column.
- 12 brands have status `active`, 1 has `demo`.
- Every new brand goes through one function, `createBrand()` at AH/brands.js:96. It has four callers: AH/worker.js:9887 (POST /api/brands), AH/worker.js:9914 (a brand made from a Meta ad account), AH/worker.js:598 and AH/newclient.js:818 (New client). NOT VERIFIED: whether the profit worker can also make a brand, and where a paused brand is switched back to active.

### Step 0, before any billing table: org_id (minimal step 1 from PLAN.md)

1. Create `org` with one row: id `org_mobius`, name "Mobius Digital", edition `agency`.
2. Add `org_id TEXT NOT NULL DEFAULT 'org_mobius'` to `brands`. PLAN.md also lists the 14 unscoped tables and the calendar tables. Billing needs only `brands.org_id`, so the rest can follow in the same step or right after.
3. Old code never names the column and keeps working. This is additive. It does not edit a Black Friday file.

PLAN.md question 3 (one shared database or one per customer) is still open. It does not block this. The tables below are the ones that would sit in the "control" database either way.

### The org table

| Column | Type | Meaning |
|---|---|---|
| id | text, random | `org_` plus a random id. Never built from the name. |
| name | text | Shown on screens and on the invoice. |
| edition | text | `agency` or `brand`. Decides the menu. |
| plan | text | `agency`, `brand`, or `none` (before a plan is picked). |
| brands_included | integer, null = no limit | 5 on Agency, 1 on Brand. The super admin can change it for one org. |
| extra_brand_price | integer cents, null = cannot add | 7900 on Agency, null on Brand. A display copy. Stripe's price is the truth. |
| comp | 0 or 1 | 1 = free. |
| comp_reason | text | Required when comp = 1. |
| comp_by | text | The member id of the super admin who set it. |
| comp_until | date, null = no end | The day the comp ends. |
| trial_end | timestamp, null | Null until first data loads, then first-data time plus 14 days. |
| first_data_at | timestamp, null | When the trial clock started. Kept so support can see why. |
| stripe_customer | text, null | `cus_...`. Null for a comped org. |
| stripe_subscription | text, null | `sub_...`. Null until a card is added. |
| status | text | One of: `setup`, `trialing`, `active`, `past_due`, `read_only`, `suspended`, `canceled`. See section 3. |
| past_due_since | timestamp, null | First failed payment of the current run. Drives the grace days. |
| ai_allowance | integer cents per brand per month, null = no cap | Proposal: 2000 on Agency, 3000 on Brand. |
| white_label | 0, 1 or 2 | 0 none, 1 logo and colour, 2 own domain and sender. |
| is_platform | 0 or 1 | 1 only on the seller's own org. Super admins must be members of this org. |
| last_active_at | timestamp | Stamped by the request guard, at most once every 15 minutes. |
| created_at, updated_at | timestamp | |

One rule for comp: when `comp = 1` and `comp_until` is empty or in the future, every limit check answers "allowed" and the billing tab says "Free plan, set by [name]". When `comp_until` passes, a daily job sets the org to `trialing` with 14 days, and emails the org owner. It never jumps straight to read-only.

Mobius's row on day one: edition `agency`, plan `agency`, comp 1, comp_reason "The owner's own agency", comp_until empty, ai_allowance empty, white_label 2, is_platform 1.

### Three small tables beside it

- `billing_event` (event_id primary key, type, org_id, received_at, processed_at, result). Every Stripe event, once. This is the idempotency table.
- `billing_invoice` (invoice_id primary key, org_id, amount_paid, tax, period_start, period_end, paid_at, hosted_url). Filled from `invoice.paid`. It is what the super admin's revenue number reads, so that screen never calls Stripe live.
- `usage` (org_id, brand_id, month, meter, usd, primary key on the first four). One row per brand per month per meter (assistant, ideas, studio, tagging, buyer read, leak finder). This is the table the editions audit asked for (A8).

The super admin tables are in section 5.

### What stays untouched until Dec 1

- The seven Black Friday files: desk.js, buyer.js, season.js, standing.js, standingimg.js, buyerlist.js, metawrite.js. Nothing in this design needs an edit to any of them.
- AH/buyerai.js. It is not on the list of seven, but buyerlist.js reads its spend rows (AH/buyerlist.js:864, VERIFIED). Its AI spend is read into `usage` by a nightly roll-up. Its own code is not rewired before Dec 1.
- The hourly cron body. The usage roll-up and the comp-end check are new, separate functions. They are added to the schedule after Dec 1.
- AH/newclient.js and the route `/stripe/webhook` (AH/worker.js:8193). These bill agency retainers. They are not reused, not edited, and not pointed at.
- The Mobius org. It is comped, so even when limit checks ship they answer "allowed" for it. No Mobius teammate should see any change.
- Before Dec 1 the only thing that touches the live database is adding empty tables and one defaulted column.

---

## 3. Stripe

### Shape

- Stripe Billing subscriptions.
- Stripe Checkout (hosted page) to take the first card. No card form of our own.
- Stripe's hosted customer portal for: update card, download invoices, add a tax id, change billing email, cancel. Plan switching and brand count stay inside the product, not in the portal, so the portal can never set a brand count the product does not agree with.
- The product never sees or stores a card number.

### Products and prices to create

Names with [Name] wait on the sale name. Lookup keys do not.

| Product name | Price | Kind | Lookup key |
|---|---|---|---|
| [Name] Brand plan | $299.00 a month | recurring, flat, quantity always 1 | `brand_monthly` |
| [Name] Agency plan | $499.00 a month | recurring, flat, quantity always 1 | `agency_base_monthly` |
| [Name] Agency extra brand | $79.00 a month per brand | recurring, per unit, quantity = active brands minus 5 | `agency_extra_brand_monthly` |
| [Name] Agency setup | $1,500.00 once | one time | `agency_setup_once` |
| [Name] Brand setup | $500.00 once | one time | `brand_setup_once` |

- Currency USD. Prices set to "tax exclusive" so tax is added on top (NOT VERIFIED which default the new account will have).
- Metadata on every product: `app = product`. The webhook ignores anything without it.
- The code finds prices by lookup key, never by a typed price id. A price change later is a new price with the same lookup key moved over, and no deploy.
- The setup amounts are the earlier audit's proposal (competitors-agency.md section 7). They are not accepted prices. See question 4.
- No yearly prices yet. The accepted prices are monthly. See question 9.

An Agency subscription has one or two lines: the base line always, and the extra-brand line once the org has a sixth brand.

Another way to do the same thing is one price with tiers (first 5 for a flat $499, then $79 each). It is one line instead of two. I did not pick it because two plain lines read more clearly on the invoice ("Agency plan $499" and "3 extra brands $237"). Either works.

### Adding brand 6

1. An owner or admin presses Add brand. The add-brand code counts active brands in the org. It is 5 and `brands_included` is 5.
2. The product asks Stripe for a preview of the change and shows it: "$79 a month more. About $41 added to your next invoice for the rest of this month." (The real number comes from Stripe's preview, not from our maths.)
3. On yes, the product updates the subscription first: extra-brand line quantity 0 to 1, with proration on, so the part-month amount is added to the next invoice. NOT VERIFIED: whether a line may sit at quantity 0. If not, the line is added at brand 6 and removed when the count drops back to 5.
4. Only when Stripe answers OK is the brand row created. If the brand insert then fails, the quantity is put back. The Stripe call carries an idempotency key of `org id + new quantity + current period start`, so a double tap cannot bill twice.
5. Stripe then sends `customer.subscription.updated`. The webhook checks that Stripe's quantity equals active brands minus included. If they differ, it writes a row for the super admin's "needs a look" list. It does not change the bill by itself.

Removing or pausing a brand: the quantity drops at the next renewal, with no part-month credit. This stops pause-and-unpause to dodge a month. It goes in the terms. See question 5.

A teammate who is not the owner or an admin cannot add a paid brand. They see "Ask [owner name]" with one button that sends the ask.

During a trial there is no subscription yet, so there is nothing to update. The trial allows the plan's included brands and no more.

### Trial that starts when first data has loaded

- Sign-up creates the org with status `setup` and `trial_end` empty. No Stripe object exists yet.
- "First data" = the first row of ad data or store orders that the sync writes for any brand of that org. The sync job sets `first_data_at = now`, `trial_end = now + 14 days`, status `trialing`. It does this once and only if `first_data_at` is empty.
- If no data has loaded 30 days after sign-up, the org is marked stalled for the super admin to chase. Nothing is deleted.
- No card is needed to start. "Add a card" opens Checkout in subscription mode. Checkout is told the trial ends on our `trial_end`, so the first charge lands on the same day our clock says. NOT VERIFIED: Checkout may refuse a trial end less than 2 days away. If so, a card added in the last 2 days starts the paid plan at once.
- 3 days before the end: Stripe sends `customer.subscription.trial_will_end` if a card is on file, and we show a banner. If no card is on file there is no Stripe event, so our own daily check shows the banner and sends the email.
- Trial ends with no card: status `read_only`. Not deleted.
- The super admin can move `trial_end` (section 5).

### Setup fee option

- A one-time price added as a second line in the same Checkout session. It is charged on the first invoice.
- NOT VERIFIED: with a trial on the subscription, the one-time line is charged at once and the monthly line waits. Check in test mode, because it decides whether the fee is "pay to start the trial" or "pay when the trial ends".
- A flag on the checkout call (`setup: true`) adds it. The super admin can waive it for one org by sending a checkout link without it. No coupon maths.

### Stripe Tax

- Turn on Stripe Tax in the product's Stripe account. Checkout collects the billing address and offers a tax id field. The subscription has automatic tax on.
- Each product gets the "software as a service, business use" tax code (NOT VERIFIED exact code; pick it from Stripe's list in the dashboard).
- Stripe Tax works out tax only in places where the business has told Stripe it is registered. Registering with a state is the owner's act, not a build step. Stripe shows a list of places where sales are getting near the line. The earlier audit's numbers (24 to 26 states tax this kind of software, about $100,000 of sales into a state) are NOT VERIFIED and need an accountant.
- Refund and cancel rule goes in the terms: cancel any time, runs to the end of the paid month, no part-month refund.

### Failed payment and dunning

Stripe retries the card by itself and sends its own reminder emails (set in the Stripe dashboard: retry for about 3 weeks, then mark the subscription unpaid, do not cancel it). NOT VERIFIED exact setting names. The product keeps its own clock from the first failure so the states below do not depend on Stripe's retry timing.

| Status | When | What the org can do | What the person sees |
|---|---|---|---|
| `setup` | Signed up, no data yet | Everything | A setup checklist |
| `trialing` | First data loaded, inside 14 days | Everything, up to the plan's included brands | "Trial: 9 days left. Add a card" |
| `active` | Paid | Everything | Nothing |
| `past_due` | Day 0 to 7 after the first failed payment | Everything | A banner for owner and admins only: "Your card did not go through. Update it by [date]" with a button to the portal. Clients see nothing. |
| `read_only` | Day 8 on. Also a trial that ended with no card, and a canceled plan after its paid month ends | Sign in, view every page, all history, export, open the portal and pay. Not allowed: ad changes, AI, new brands, scheduled sends, invites. Data sync keeps running for 30 more days so the numbers are right the moment they pay. | A bar on every page for the team: "Read-only until the bill is paid". Client logins still open and see no bar. |
| `suspended` | Set by the super admin by hand (abuse, chargeback, 60 days unpaid with no reply) | The owner can sign in and sees only the billing page and export. Sync is off. Client logins see a plain "This page is paused" with no reason. | The billing page |
| `canceled` | They canceled and the paid month ended | Same as `read_only` | "Your plan ended on [date]. Start again" |

- Paying moves the org straight back to `active`. Nothing has to be rebuilt.
- Data is never deleted for not paying. Deleting happens only when the org owner asks for it (the delete-a-brand job in PLAN.md) or under a rule the lawyer writes into the terms, with notice.
- Nothing moves to `suspended` on a timer. A person decides.

### Webhook

- A new public route, `POST /billing/webhook`, with its own signing secret held as a worker secret. It is not the retainer route.
- Events to handle:
  - `checkout.session.completed`: save the customer and subscription ids on the org.
  - `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`: set status, plan, quantities, trial end.
  - `customer.subscription.trial_will_end`: banner and email.
  - `invoice.paid`: write `billing_invoice`, clear `past_due_since`, status `active`.
  - `invoice.payment_failed`: set `past_due_since` if empty, status `past_due`.
  - `invoice.payment_action_required`: banner "your bank needs you to confirm".
  - `charge.dispute.created`: a row on the super admin's "needs a look" list. No automatic action.
  - Everything else: answer 200 and ignore.
- Idempotency rule, three parts:
  1. Check the signature. Then insert the event id into `billing_event`. If the id was already there, answer 200 and stop.
  2. Never trust the order events arrive in. On any subscription or invoice event, fetch the subscription from Stripe and write the org's state from that fresh copy.
  3. Every write we send to Stripe carries an idempotency key built from the org id and the intended result.
- If processing fails after the insert, the row keeps `processed_at` empty and a 5-minute job retries it. The route still answers 200 so Stripe does not pile up retries.
- A daily job compares every org that has a subscription against Stripe (status and quantity) and lists any difference for the super admin. A missed webhook is caught within a day.

What I read in the retainer webhook (AH/newclient.js:540-557, VERIFIED): it handles only `invoice.paid`, it has no event-id check, and its signing secret sits in the `settings` table, not in a worker secret. That is fine for its one job. It is why the product needs its own route and not a copy.

### One Stripe account or two

Recommendation: a separate Stripe account for the product, opened under the same Stripe login. NOT VERIFIED that the login can hold a second account with the same business details; I believe it can.

Why, given the existing account bills agency retainers:
1. Tax. Stripe Tax settings and registrations are per account. Retainers are a service and the product is software. They are taxed differently in many states. Turning tax on in the shared account risks adding tax to retainer invoices.
2. Dunning. Retry rules and reminder emails are per account. The retainer flow sends an invoice first and switches to autopay later (AH/newclient.js:435-441, VERIFIED). The product wants card-first with automatic retries. One set of rules cannot fit both.
3. The name on the card statement, the invoice logo and the support email are per account. The product will be sold under a different name, maybe from a different company (PLAN.md questions 5 and 6).
4. Webhooks. In one account, both routes get both kinds of events. The retainer route looks a subscription up in `p_newclient` and would find nothing, so it is harmless today (VERIFIED at AH/newclient.js:554). But every future change on either side would have to remember the other.
5. Keys. The retainer key can create invoices for real clients. The product's key should not be able to.
6. Reports. Monthly recurring revenue for the product stays clean, and selling the product later does not mean untangling retainers.

The cost: one more Stripe onboarding form and one more payout line at the bank. If the answer to PLAN.md question 6 is "separate company", a separate account is required anyway.

If the owner still wants one account: separate products, `app = product` metadata on everything, a second webhook endpoint that filters on it, a second restricted key, and tax left off on retainer prices. It works. It is the more fragile choice.

### Test mode first

- Everything in this section can be built and run in Stripe test mode with test cards and Stripe's test clocks (which move a subscription forward in time to play out a trial end and a failed payment). NOT VERIFIED that test clocks cover Checkout-made subscriptions; if not, make the test subscription by API.
- Worker secrets, names only: `BILLING_STRIPE_KEY` (a restricted key), `BILLING_WEBHOOK_SECRET`. Test values go on a staging worker. Live values are set by the owner only when section 6 step 13 is reached.
- A build made against test mode refuses to start if it is handed a live key and a flag says "test". That one check stops the classic mistake.

---

## 4. Plan limits enforced in code

Three limits. Each has one place in code.

### Limit 1: brands

- Where: inside `createBrand()` at AH/brands.js:96. All four callers go through it (VERIFIED), so one check covers them. Add a second call to the same check wherever a paused brand is set back to active (NOT VERIFIED where that is).
- The check, in words: if the org is comped, allow. If status is `read_only`, `suspended` or `canceled`, refuse. Count active brands. If under `brands_included`, allow. If at or over it and `extra_brand_price` is set and a subscription exists, answer "needs confirm" with the price. If `extra_brand_price` is empty, answer "needs upgrade".
- `createBrand()` must be told the org. Today it is not (VERIFIED: its inputs are name, two Slack channels, zone, currency). Until the request context exists, the org defaults to `org_mobius`, which is comped, so nothing changes for Mobius.
- What the person sees:
  - Agency, brand 6 or more, owner or admin: a sheet. "This is brand 6. Your plan includes 5. Adding it is $79 a month. About $41 goes on your next invoice for the rest of this month." Buttons: "Add brand, $79 a month" and "Not now".
  - Agency, brand 6 or more, any other teammate: "Your plan includes 5 brands. Ask [owner name] to add one." One button: "Ask [owner name]".
  - Brand plan, second brand: "The Brand plan is for one brand. The Agency plan is $499 a month with 5 brands." Buttons: "Switch to Agency" and "Not now".
  - Trial at the limit: "Your trial includes 5 brands. Add a card to add more."
  - Read-only: "Pay the open invoice to add a brand." Button to the portal.
- The server refuses with a code the page can read (`brand_limit`, with `price`, `included`, `used`), never a bare error. The page never decides the limit by itself.

### Limit 2: AI allowance, per brand per month, with a visible bar

- The allowance: `ai_allowance` times active brands, pooled across the org. Five brands at $20 is one $100 pool. A lone brand has its own $30. Resets on the 1st, in the org's time zone.
- Where it is counted: one function, `recordAi(org, brand, meter, usd)`, that adds to `usage`. AI cost is recorded in at least nine places today (VERIFIED from the note at AH/agency.js:23-27 and a search: `strat_run`, `idea_run`, three Studio tables, `ad_tag`, and three kinds of `settings` rows). Step one is a nightly roll-up from those into `usage`. Step two moves each place to call `recordAi` directly, buyerai.js last and after Dec 1.
- Where it is enforced: the same spot in the access guard that already stops a client at a daily dollar cap (the `cap` rule, AH/brandguard.js:26-27 and :126-134, VERIFIED). The org check goes beside it: any route marked `cap` asks "is this org's pool spent?" before the handler runs. Scheduled AI jobs ask the same question before each brand.
- The bar: on Plan and billing, and a thin one on the assistant and in Studio. "AI use this month: $61 of $100." Amber at 80 percent. Each brand's share is listed under it so an agency can see which brand is heavy.
- At 100 percent the person sees: "This month's AI use is spent. It resets on Dec 1." Owner and admins also get a button: "Add $20 of AI use for $25". Everything that is not AI keeps working: numbers, reports already written, ad changes.
- At 80 percent the owner and admins get one email and one in-app note. Once a month, not daily.
- A comped org has no cap, but its use is still counted so the super admin can see what Mobius costs.
- A first look at real cost (VERIFIED by a read-only query today, the assistant's table only): the assistant cost $75.78 in October across 9 brands (data starts Oct 9), and $31.26 from Nov 1 to 24 across 7 brands. The heaviest single brand was $13.10 in a month. So $20 a brand covers the assistant with room. NOT VERIFIED: Studio images and video, tagging, the buyer read and the leak finder are not in that number. Add them up before the allowance is promised on a pricing page.

### Limit 3: white label level

- 0 = none. 1 = the agency's logo and colour on client pages, "by [Name]" shown. 2 = own domain, email from the agency's own address, "by [Name]" removed.
- Agency plan = level 1. Brand plan = level 0 (it has no clients to show a label to). Level 2 is on no accepted plan. The super admin can set it for one org by hand. See question 7.
- Where: the route that saves org branding refuses the domain and sender fields under level 2, and refuses logo and colour under level 1. The page footer reads the level when it draws.
- What the person sees: the level-2 fields are shown greyed with "Not part of your plan. Ask us." Never hidden, so they know it exists.

### Never limited

- Seats. No count, no check, no nag.
- Client logins. Free, any number, and they keep working through `past_due` and `read_only`.
- History. No plan shortens how far back anyone can look. Read-only never hides old data.
- Export, and the billing page itself. Both work in every status, `suspended` included.
- Sign-in. Nobody is locked out of their own data for money.

---

## 5. Super admin

### What it is

A separate area that only the seller's owner can open. It is not a tab in Agency settings. It has its own address (for example `admin.` on the product's domain), its own routes under `/api/sa/`, and its own short session. An agency owner at a customer never sees a link to it.

### How the owner's identity is protected

Today (VERIFIED): the owner is a typed email in at least three files (AH/agency.js:42, AH/clients.js:24, AH/brandguard.js:34), and anyone holding the `ADMIN_TOKEN` secret is also treated as owner (AH/agency.js:88). The security audit found that a login with no email is treated as owner too. None of that may open the super admin.

The design:
1. The role is data. A `platform_role` column on the member row, value `super_admin`, allowed only on a member of the org with `is_platform = 1`.
2. No route can write that column. It is set by one database command run by the person who holds the Cloudflare account. That is also the recovery path if the owner is locked out.
3. A second factor every time. After normal sign-in, `/api/sa/*` also needs a 6-digit code from an authenticator app. The secret behind the codes is stored sealed with a worker-secret key, never in plain text. Ten one-time recovery codes are shown once at setup.
4. A separate short session. Entering the code gives a super admin session that ends after 30 minutes idle and 8 hours at most. It is a different token from the normal app session, so a stolen app token cannot open the area.
5. The code is asked for again before four actions: comp, suspend, change limits, start support access.
6. `ADMIN_TOKEN`, the MCP door and any nameless login are refused on `/api/sa/*`. A real person with a member row, every time.
7. Optional outer wall: Cloudflare Access in front of the admin address, so the page does not even load for a stranger. NOT VERIFIED that it is free at this size. It is a setting the owner clicks, not code.
8. An email to the owner on every super admin sign-in and every failed code. If it was not them, they know within a minute.

PLAN.md puts passkeys on the skip list, so this uses authenticator codes.

### What it can do

- See every org: plan, status, brands used and included, seats, last active, AI spend this month, monthly revenue, total paid.
- Comp a plan: free, with a reason (required) and an end date (optional).
- Extend a trial: a new end date and a reason.
- Change limits for one org: brands included, AI allowance, white label level. A custom price is not a limit. It is a comp or a Stripe coupon.
- Suspend and unsuspend, with a reason.
- Support access (impersonation), only as below.
- Read the audit log. Nothing in the area can edit or delete it.

### Support access: only through a logged, time-limited grant

Today (VERIFIED at AH/clients.js:361-367): "See Locus as a client" mints a normal session for that client's email. In the lines I read it writes no log, has no shorter life than any other session, and nothing marks the session as a preview. That is fine inside one agency. It cannot be how the seller enters a paying customer's account.

The design:
1. The grant comes from the customer. Their owner presses "Let support in" on their Help page and picks 30 or 60 minutes and "look only" or "look and change". Or the super admin presses "Ask for access" and the customer's owner gets an email with Approve and Decline.
2. Without an approved grant there is no way in. No back door for "just a quick look". For the seller's own org and for comped orgs the seller runs, the super admin can self-approve, and it is still logged.
3. Starting a grant mints a session that carries the grant id and dies when the grant does. Longest life: 60 minutes. Either side can end it early.
4. A banner on every page for the whole grant, which cannot be closed: "[Name] support is viewing this account. Ends 3:42pm. End now." The customer's own team sees a line too: "Support has access until 3:42pm."
5. Default is look only. Under "look and change" these are still refused: members and roles, connections and keys, export, delete, billing.
6. Every request made under the grant is logged with the grant id. The customer can read that list in their own account.
7. The existing "See as a client" stays for an agency looking at its own clients. It should get the same banner and a log line. That is a separate small fix.

### Audit log of every super admin action

- One table, add-only. No route updates or deletes a row.
- Every write route under `/api/sa/` runs through one wrapper that saves the change and the log row together, so one cannot happen without the other. A test fails the build if a write route skips the wrapper.
- Each row: when, who, action, org, what it was before, what it is after, the typed reason, the address it came from, and the grant id if any.
- Sign-ins and failed codes are logged too.
- Copied out nightly with the database export in PLAN.md.

### Tables

- `member.platform_role` (a column) and `member_mfa` (member_id, sealed secret, hashed recovery codes, set_at, last_used_at).
- `sa_session` (id, member_id, started_at, last_seen_at, expires_at, ip).
- `sa_audit` (id, at, member_id, action, org_id, target, before_json, after_json, reason, ip, grant_id).
- `support_grant` (id, org_id, asked_by, approved_by, scope look or change, reason, asked_at, approved_at, expires_at, ended_at, ended_by).
- `sa_flag` (id, org_id, kind, detail, opened_at, closed_at, closed_by). The "needs a look" list: a bill that does not match the brand count, a dispute, a stalled setup.
- Reads `org`, `billing_event`, `billing_invoice`, `usage` from section 2.

`member` itself is step 2 of the tenant work in PLAN.md. Until it exists, the super admin cannot be built the safe way. Do not ship a stopgap that checks a typed email.

### Routes

For the customer (inside the app):
- `GET /api/billing`: plan, status, brands used and included, trial days left, AI bar, next invoice estimate.
- `POST /api/billing/checkout`: body is plan and setup yes or no. Returns the Checkout link. Owner or admin only.
- `POST /api/billing/portal`: returns the portal link. Owner or admin only.
- `POST /api/billing/brand-preview`: what the next brand will cost today.
- `POST /api/billing/ai-topup`: buy more AI use. Later.
- `POST /api/support-grant`, `POST /api/support-grant/:id/approve`, `POST /api/support-grant/:id/end`, `GET /api/support-grant/log`.
- `POST /billing/webhook`: public, signed, Stripe only.

For the super admin:
- `POST /api/sa/session` (enter the code), `DELETE /api/sa/session`.
- `GET /api/sa/orgs`, `GET /api/sa/orgs/:id`.
- `POST /api/sa/orgs/:id/comp`, `DELETE /api/sa/orgs/:id/comp`.
- `POST /api/sa/orgs/:id/trial`.
- `PUT /api/sa/orgs/:id/limits`.
- `POST /api/sa/orgs/:id/suspend`, `POST /api/sa/orgs/:id/unsuspend`.
- `POST /api/sa/orgs/:id/grant-request`, `POST /api/sa/grants/:id/start`, `POST /api/sa/grants/:id/end`.
- `GET /api/sa/revenue`, `GET /api/sa/usage`, `GET /api/sa/flags`, `POST /api/sa/flags/:id/close`.
- `GET /api/sa/audit`.

### The 6 screens

1. Orgs. Every org in one list: plan, status, brands used of included, seats, last active, AI spend this month, monthly revenue. Sort and search. A red dot on anything on the "needs a look" list.
2. One org. Its plan, limits, bill history, brands, people, and the buttons: comp, extend trial, change limits, suspend, ask for access. Each button opens a sheet that needs a reason.
3. Revenue. Monthly recurring revenue, new, lost, past due, comped value given away, and trials ending this week. Read from our own invoice table, not from Stripe live.
4. AI spend. What each org used against its allowance this month, and what the seller paid in total. Shows who costs more than they pay.
5. Support access. Open and past grants: who asked, who approved, how long, what was done. The Start and End buttons live here.
6. Audit log. Every super admin action, newest first, filter by org or action. Read only.

---

## 6. Build order

Size: S under 2 hours, M under a day, L more. "Test mode" means it can be built and proven now with no purchase and no live Stripe object. "Owner's click" means only the owner can do it.

1. Add the `org` table, the Mobius row and `brands.org_id`. S. No purchase. Additive, safe before Dec 1.
2. Add the empty tables: `billing_event`, `billing_invoice`, `usage`, `sa_audit`, `support_grant`, `sa_flag`. S. No purchase.
3. Nightly roll-up of today's AI cost into `usage`. M. No purchase. Schedule it after Dec 1.
4. Plan and billing tab, read-only: plan, brands used, AI bar, "Free plan" for Mobius. M. No purchase. It lives in v5, so it goes to that build.
5. Open the product's Stripe account and switch to test mode. Owner's click. No cost. This is the only thing that blocks steps 6 to 9.
6. Create the five test-mode products and prices from a script, by lookup key. S. Test mode.
7. Checkout, the portal link and `/billing/webhook` with the idempotency table. L. Test mode.
8. The status machine: trial from first data, past due, read-only, the banners, and the read-only guard on write routes. L. Test mode with test clocks. The guard goes in the access guard, not in a Black Friday file. Ship after Dec 1.
9. The brand limit inside `createBrand()` with the confirm sheet and the quantity update. M. Test mode. After Dec 1, because New client calls it.
10. The AI pool check beside the client cap, the 80 percent note and the stop. M. No purchase.
11. The white label level check on the branding save. S. No purchase. Waits on white label level 1 existing at all.
12. People tables and the request context (PLAN.md tenant steps 2 and 3). L. No purchase. This is not billing work, but the super admin and "owner or admin only" both need it.
13. Super admin: the role column, authenticator codes, the short session, the six screens, comp, trial, limits, suspend, the audit wrapper. L. No purchase. Needs step 12.
14. Support access grants with the banner and the request log. M. No purchase. Needs step 12.
15. Daily compare of our orgs against Stripe, and the "needs a look" list. S. Test mode.
16. Lawyer: refund and cancel rule, what read-only means, when data may be deleted. Purchase (lawyer time). Already on PLAN.md.
17. Stripe Tax: turn it on, pick the tax code, register where the accountant says. Owner's click, and a purchase where a state charges to register. Stripe Tax itself takes a small fee per taxed invoice (NOT VERIFIED amount).
18. Live mode: finish Stripe's business details and bank, create the five live products with the same script, set the two live secrets on the worker, add the live webhook endpoint. Owner's click. No cost to create. Stripe takes its fee per payment.
19. One real card through the whole path on a throwaway org, then refund it. Owner's click, a real charge that is refunded.
20. Turn sign-up on for outsiders. Owner's click. Blocked by everything in PLAN.md section 3, not only by billing.

Steps 1 to 4 and 6 to 11 need nothing bought. Steps 6 to 9 and 15 need only the free test account from step 5.

---

## 7. Open questions for the owner

1. A separate Stripe account for the product, not the one that bills retainers? Yes or no. (I say yes.)
2. Trial is 14 days on both plans, no card to start? Yes or no.
3. Grace is 7 days of full use after a failed card, then read-only? Yes or no.
4. Charge a setup fee while setup is done by hand ($1,500 Agency, $500 Brand)? Yes or no.
5. A removed or paused brand stops costing at the next renewal, with no part-month refund? Yes or no.
6. A second brand on the Brand plan means moving to Agency at $499 (no "$199 second store" add-on)? Yes or no.
7. Sell white label level 2 (own domain and sender) as a paid add-on later, and until then only the super admin can switch it on? Yes or no.
8. AI allowance is $20 a brand a month on Agency and $30 on Brand, pooled, with a hard stop at 100 percent? Yes or no.
9. Offer a yearly price at launch? Yes or no. (Not in the accepted prices. I say no until there are ten customers.)
10. May the super admin enter a customer's account only with that customer's approval, with no override? Yes or no.
11. Is the owner fine using an authenticator app code every time the super admin is opened? Yes or no.
12. Should a comp that ends roll into a 14-day trial, not straight to read-only? Yes or no.
13. In read-only, should client logins keep working? Yes or no. (I say yes: an agency's late card should not show to its clients in week two.)
14. Does Mobius's own AI use stay uncapped but counted? Yes or no.

---

## What I could not verify

- Any Stripe behaviour. I did not open Stripe's docs or call Stripe. The ones that matter most: a line at quantity 0, a one-time fee beside a trial, the shortest trial Checkout accepts, test clocks with Checkout, and a second account under one login.
- Tax rules. All of them. They need an accountant.
- Real AI cost per brand beyond the assistant's own table.
- Whether the profit worker can create a brand, and where a paused brand is switched back on.
- Whether `clients/preview` is logged somewhere outside the seven lines I read.
- Cloudflare Access pricing.
- What anyone will pay. The prices are accepted, not tested.
