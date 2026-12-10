# The game plan: what we do next, and when the build starts

Written Tue 2026-11-24, about 5pm Central. Read only: nothing was changed anywhere except this file.

Marks: **[V: source]** = checked today. **[NV]** = not verified. Short paths: `r6/` `r7/` `r8/` `r9/` = the round folders in `docs/locus-audit-2026-11-23/`. "Mocks" = the scratchpad folder `mocks/project/`.

Read for this: `r6/steps.md`, `r6/agency-needs.md`, `r7/meeting-audit.md`, every file in `r8/` (settings-goals, alerts, pipeline-review, tagging, creative-research, google, amazon-data, amazon-done, shopify-issues, shopify-submit), the top of `r9/look-study.md`, the mock folder listing, and the text of 5 mocks. `r8/reports-agenda.md` does not exist [V: ls], so the pre-read and agenda below come from `r7/meeting-audit.md` and the mocks `MeetingAgenda`, `MeetingPreRead`, `PreReadBrand`. No mock was opened as a picture for this file.

---

## 1. WHERE WE ARE (6 lines)

1. The design is close to done: 71 mock screens exist [V: ls mocks, 71 `.dc.html`]. The repo copy holds only 44 [V: ls `docs/.../mocks/project`], and a reboot wipes the scratchpad, so copying them in is the first job.
2. Nothing of the new Locus is built. There is no `profit/v5/` folder [V: ls]. Cole has not yet said yes to the menu, the look or the round 8 designs.
3. The War Room rule is safe: its branch merged into `main` as PR #319 [V: git log origin/main]. 3 small commits (client update layouts) are still only on the branch [V: git log main..branch].
4. Round 8 found six things that are wrong today and fixable: goals are up to 9 numbers in 6 places [V: r8/settings-goals.md:14], about 20 Locus posts a day that nobody answers [V: r8/alerts.md:8], a hidden switch that stopped Rob approving [V: r8/pipeline-review.md:13], AI tags right about 2 times in 3 [V: r8/tagging.md:15], Google judged on Google's own count [V: r8/google.md:17], and Amazon search terms sitting unused in Triple Whale [V: r8/amazon-data.md:15].
5. The Shopify fixes are merged (PR #318) [V: git log] but not resubmitted: it needs a proof link and Cole's click [V: r8/shopify-submit.md:7-15].
6. Black Friday starts Thu Nov 26. So the build goes in behind a switch that is off, and nothing the War Room uses is touched until Dec 1.

---

## 2. THE FINAL MENU

Marks after each line: **(mocked)** = has its own mock, file named. **(copy)** = built straight from a mocked layout or from today's page. **(needs a mock)** = draw it first. Whether a mock exists was checked by file name and by searching the mock text [V: ls, grep]; whether each mock matches this menu line for line was not checked [NV].

One known fault in every mock: the left menu still lists pages that are cut (Money leaks, Benchmarks, Week ahead, Billing and Margin as two rows) [V: text of HookBank, MeetingAgenda, GoogleOverview mocks]. The menu below wins. One new shell mock fixes it.

### Before you are in

- Sign in (mocked: LookA to LookD_SignIn)
- Loading (mocked: LookA to LookD_Loading)

### Brand view

- **Home** (mocked: Main, ClientHome). "Start meeting" button for the team.
- **Business**
  - This month
    - Pace (mocked: ThisMonth)
    - Week by week (needs a mock)
    - Profit, with Costs under the waterfall (copy: today's page)
    - Plan (copy: today's page)
  - Full funnel
    - Whole funnel (mocked: FullFunnel)
    - Website steps (copy: today's page)
    - Path to purchase (mocked: PathToPurchase, PathAds)
  - Customers
    - Snapshot (mocked: Customers)
    - LTV (copy: Customers)
    - Repeat orders (copy: Customers)
    - What they buy next (mocked: BuyNext, BuyNextSimple)
  - Sales: By day, Products, Inventory (copy: today's pages)
  - Website
    - Pages, "Pages to fix" on top (mocked: Pages)
    - SEO (copy: today's page)
- **Ads**
  - All platforms
    - Side by side (mocked: AllPlatforms)
    - Live now (needs a mock)
    - Changes made (copy: today's change log with a platform chip)
  - Meta
    - Overview (mocked: Meta)
    - Live now (mocked: MetaLiveNow)
    - Top ads (mocked: MetaTopAds)
    - Suggestions, team only (mocked: MetaSuggestions)
    - Load ads, team only (mocked: MetaLoadAds)
    - Changes made (copy)
  - Google, 5 tabs, round 8 [V: r8/google.md:195-255]
    - Overview: brand against non-brand, Triple Whale first, "Google says" second (mocked: GoogleOverview)
    - Search terms (mocked: GoogleSearchTerms)
    - Products and ads (copy: AmazonProducts)
    - Suggestions, team only (copy: MetaSuggestions)
    - Changes made (copy)
  - TikTok, totals only (copy: Google tiles)
  - Amazon, 3 tabs, round 8 [V: r8/amazon-data.md:124-130]
    - Overview (mocked: AmazonOverview)
    - Search (copy: GoogleSearchTerms)
    - Products (mocked: AmazonProducts)
- **Email & SMS**
  - Snapshot (mocked: EmailSMS)
  - Campaigns, Flows, List Growth (copy: EmailSMS)
- **Creative**, round 8 [V: r8/creative-research.md:224-255]
  - Creative review, one page, no tabs (mocked: CreativeReview)
  - What works, 7 tabs
    - Learned, the page opens here (needs a mock)
    - Hooks (mocked: HookBank)
    - Ad type (mocked: CreativeAnalysis)
    - Copy (mocked: CopyAnalysis)
    - Angles (copy: CreativeAnalysis)
    - Landing pages (mocked: LandingPages)
    - Competitors (needs a mock)
    - "Brief this" sheet, opens from any tab (mocked: InsightToBrief)
  - Production
    - Board, with a Board / List switch (mocked: Production)
    - The card: Ads, Brief, Notes, In Meta (mocked: ProductionCard)
    - Client review link, no login (mocked: ClientReview, PhoneClientReview)
  - Creators: To review with Creator moves, Videos, People (copy: today's pages)
  - Library: Photos, Footage, Reference ads (copy: today's page)
- **Calendar**
  - Calendar, Week / Month switch (copy: today's page)
  - Offers (copy)
  - Black Friday, in season: Pace (mocked: WarRoom), Plan (copy)
- **Reports**: Reports, Documents (copy: today's pages)
- **Requests**, one list (copy)
- **Top bar and foot**
  - Ask Locus AI (mocked: AskAI)
  - Notification bell: Needs you, Watching, Done today (needs a mock) [V: r8/alerts.md:172-179]
  - Tasks, team only (copy)
  - Pinned, Old / New switch, "See as client", the client's trimmed menu (needs a mock: one shell frame)
  - Brand settings, team only, 4 tabs, round 8 [V: r8/settings-goals.md:283-290]
    - Goals, opens first: 4 inputs, Locus works out the rest (mocked: SettingsGoals)
    - Brand (copy: today's page)
    - Integrations, one status card per connection (copy: today's page)
    - People and sending, with the client daily switches (copy: SettingsAlerts rows)

### Agency view

- **All brands**
  - Today (mocked: AgencyToday)
  - This month: Pace, Profit (copy: AgencyToday brand card)
- **Ads**
  - All platforms: Side by side, Changes made (copy)
  - Meta: Suggestions, Overview, Load ads (copy)
  - Google: Suggestions, Overview, Search terms (copy)
- **Creative**
  - Production: Pipeline, 8 stages, flag where the board and Meta disagree (needs a mock); Needs someone (copy)
  - Creators: To review, By brand (copy)
- **Calendar**: Calendar (copy); Black Friday Pace (mocked: WarRoom), Plan (copy)
- **Reports**: To send, Shared links (copy)
- **Clients**
  - Client list (copy)
  - Requests (copy)
  - Meetings
    - Agenda, sends Sunday 6pm (mocked: MeetingAgenda)
    - Pre-read, one page per brand (mocked: MeetingPreRead, PreReadBrand)
    - Run the meeting, Past meetings (copy)
- **Mobius**: Money (Billing, Margin), Team, Platform status (copy)
- **Agency settings**, 6 tabs [V: r8/settings-goals.md:298-307]
  - Clients, Team, Integrations, Ask Locus (copy: today's pages)
  - How we run ads: the one copy of the ad call rules (copy: SettingsGoals rows)
  - Sending and notifications: who gets what, when (mocked: SettingsAlerts)

### Meetings (full screen, steps across the top)

- Team meeting, 45 minutes [V: r7/meeting-audit.md:159-170]
  - Scoreboard (mocked: MeetingScoreboard)
  - Promises, Brand: decide, Pipeline, Learned, Close (mocked: MeetingTeam, MeetingTeamMeta. Not checked step by step [NV])
- Client meeting, 6 steps, 25 minutes (mocked: MeetingClient)
- Creator meeting (copy: today's runner)

### Phone and tablet

- Phone: Home, Ads, Live now, Suggestions, War Room, Customers, Ask, More, Client review (mocked: 9 Phone files)
- Tablet: Home, Flow (mocked: TabletHome, TabletFlow)
- Every other page at phone width (copy: PhoneMore and the kit)

---

## 3. WHAT COLE APPROVES (12 yes or no)

**The rule: anything you do not mention is approved.** Say "yes to all", or name the numbers you want changed.

| # | Yes or no? | Pick | Why, in one line |
|---|---|---|---|
| 1 | Freeze the menu in section 2. | Yes | Every page answers a question a named person asks, and every add has a weekly user [V: r6/agency-needs.md:26-127, 372]. |
| 2 | The look is Look A (light, sky to indigo), with Locus as the name on sign in and loading. | Yes | Closest to the light look you approved first [V: r9/look-study.md:20, 161]. Say B, C or D to change it. |
| 3 | The team meeting becomes 45 minutes on 6 screens. Numbers move to a pre-read sent Sunday 6pm. | Yes | You spoke 83% of the words and no budget was set with a number in 4 meetings [V: r7/meeting-audit.md:30, 79]. |
| 4 | Goals: one screen per brand with 4 inputs. Locus works out break-even, goal MER and cost per new customer. Ad call rules move to the agency. | Yes | Today it is up to 9 numbers in 6 places and they disagree [V: r8/settings-goals.md:14]. |
| 5 | Messages: one morning DM per person, one client daily, the War Room, outages. All else goes to a bell in Locus. | Yes | About 20 posts a day, zero human replies in a week [V: r8/alerts.md:8]. |
| 6 | Client review: a link always shows Approve. One "Send to client" button. Review splits into Team review and Client review. | Yes | Rob typed "Approved!" 16 times because the buttons were hidden [V: r8/pipeline-review.md:13]. |
| 7 | Creative: Creative review plus What works with 7 tabs. Hide the AI's Format, Hook and Words tags until a re-tag passes a 50 ad check. | Yes | Those three tags are right about half the time [V: r8/tagging.md:17]. |
| 8 | Google: 5 tabs, every sale number is Triple Whale 7-day click, "Google says" as a second column. | Yes | Non-brand Google runs 1.28x on Lucky and 1.29x on Dartee and the page hides it [V: r8/google.md:19-20]. |
| 9 | Amazon: 3 tabs built from Triple Whale now. File the free Ads API form but build nothing on it. | Yes | Bonk's search terms are already in Triple Whale [V: r8/amazon-data.md:15]. |
| 10 | This week: new worker routes in new files only, one deploy, no cron change. Anything that edits the War Room, the tagger or the review gate waits for Dec 1. | Yes | A bad deploy mid sale costs more than a week's wait [V: r6/steps.md:211-215]. |
| 11 | The switch: off by default. The team flips only after the final audit passes. Clients no earlier than Tue Dec 1. Old Locus stays in the account menu to Dec 15. | Yes | Nobody learns a new menu on Black Friday by force. |
| 12 | After Black Friday week: stop the Frame pull and the Asana mirror. Do not buy Motion, Foreplay or the $149 Data Dive plan. | Yes | Frame puts wrong files on cards [V: r8/pipeline-review.md:178]. Locus already holds the data the tools sell [V: r8/creative-research.md:268]. |

---

## 4. WHAT IS LEFT TO MOCK

**Needs a mock before the build (8, names only):**

1. Shell frame with the final menu (Pinned, Old / New switch, the client's trimmed menu)
2. This month > Week by week
3. All platforms > Live now
4. Agency > Production > Pipeline
5. Notification bell (Needs you, Watching, Done today)
6. What works > Learned
7. What works > Competitors
8. "No sales source" and "not connected" states (Home and Suggestions, VetriPaws)

**Built straight from a mocked layout, judged from the built screenshot:** every line marked (copy) in section 2. In short: all Changes made lists, Google Products and ads and Suggestions, Amazon Search, TikTok, Customers LTV and Repeat orders, the three Email tabs, What works Angles, the agency pages, Brand settings Brand / Integrations / People and sending, Agency settings, Creators, Library, Calendar, Reports, Requests, the creator meeting, every page at phone width, and the other screens in Look A once the look is picked (a colour token swap in `look.css`, not a redraw [NV]).

---

## 5. THE BUILD, in order

Guard rails for Black Friday week, all stages [V: r6/steps.md:84-98, 207-223]:

- **Switch default off.** `pf_v5` flag. With it off, no file under `profit/v5/` loads and today's Locus is unchanged. Tested on every merge.
- **War Room code frozen.** Nobody edits `desk.js`, `buyer.js`, both `season.js`, `standing.js`, `standingimg.js`, `buyerlist.js`, `metawrite.js`. The new menu opens those pages as they are.
- **New routes in new files.** No cron change. One worker deploy, in the morning before the first check-in, then watch the next check-in arrive. Rollback is one revert.
- Old page ids and `?open=` links keep working. Each page package edits only its own folder.

| # | Stage | What Cole sees at the end | In parallel | Worker changes |
|---|---|---|---|---|
| 0 | Copy all 71 mocks into the repo and commit. | Nothing new. The mocks are safe. | | No |
| 1 | Mock the 8 screens in section 4. | 8 new mocks to say yes or changes to. | 8 at once, alongside stage 2 | No |
| 2 | Shell and look, built alone: the flag, the menu, the shared kit, sign in, loading, a stub for every page. | With `?v5=1`: the new menu in Look A. Every item opens today's page or a "coming" card. With the flag off: no change. | Nothing else touches the shell files | No |
| 3 | Pages: 15 packages, each in its own folder (Home, This month, Full funnel, Customers, Sales and Website, All platforms, Meta, Google and TikTok and Amazon, Email, What works and Creative review, Production and Creators and Library, Meetings and pre-read, Calendar, Reports and Clients and Mobius, Ask and Tasks and Settings). | A review page: each built screen beside its mock, in batches. Yes or changes per screen. | All 15 at once, with stage 4 | No (built on today's routes and sample files) |
| 4 | New read-only routes: What works (ad type, landing pages, copy), paths and buy next, Amazon with search terms, email list growth, Triple Whale per Google campaign, pins. | The stage 3 pages switch from sample numbers to real ones. | 7 at once | **Yes.** New files only. One deploy. |
| 5 | Phone, tablet and the client view. | Every page at phone width, and "See as client" on a test login. | 2 at once | No |
| 6 | The final audit (section 6). | One table: every page, pass or fail on 6 checks. | | No |
| 7 | The flip: Cole first, then the team. Clients from Dec 1 on Cole's yes. | The new Locus by default, "Old Locus" in the account menu. | | No |
| 8 | From Dec 1, the fixes that edit live code: review link always shows Approve plus one Send button and two review stages; Goals maths and the hard coded 2.50x removed; the morning DM and the bell replacing channel cards; the tagger rebuild with click to fix; the video reader for Hooks; Frame pull and Asana mirror off. | Each one as its own small release with a before and after. | 4 or 5 at once, none share files | **Yes.** Edits existing worker files, so after Cyber Monday only. |

Until stage 8 ships, the new screens for Goals, the bell, the client review page and Hooks show what today's data allows and say what is coming. They do not fake it.

Sizes and how many stages fit in a day are not verified [NV]. A page that is not ready stays a stub that opens the old page, so a slip never blocks the flip.

---

## 6. THE FINAL AUDIT, before the switch is flipped

Every page in section 2 gets one row and six checks. A page that fails any check stays a stub that opens the old page.

| # | Check | How | Pass means |
|---|---|---|---|
| 1 | Matches its mock | Screenshot at 1440 wide beside the mock, or beside its template for a (copy) page. Every difference listed. | Each difference fixed or explained in one line. |
| 2 | Real data loads, with and without Triple Whale | Open for Dartee (Triple Whale, most data) and VetriPaws (no sales source). Compare 3 numbers with the old page, same brand, same dates. | Numbers match the old page. VetriPaws shows "no sales source", never 0. |
| 3 | Speed | Time from click to the page being usable, on the live site with the flag on, 3 tries. | Under 2 seconds, cached. A first load over that shows a skeleton, not a blank. |
| 4 | Phone | 390 wide: no sideways scroll, buttons at thumb height, sheets from the bottom. | Usable with one hand. |
| 5 | A client login sees nothing internal | Sign in with a test client login for one brand. Walk the whole menu. Call every new route with the client token. | No team page, no other brand, no Suggestions, no Tasks, no settings. Every new route refuses another brand. |
| 6 | Every old link still works | A list of old page ids and `?open=` links, including the War Room DM links and the client Updates link, opened with the flag on and off. | Each lands on the same page as before. |

Also checked once, for the whole app: flag off is today's Locus (old menu, three old pages, three old links); no em dashes; ROAS for one platform and MER for the store; a source chip on every number; the 9am War Room check-in arrives after the worker deploy.

---

## 7. NEEDS COLE (only he can do these)

1. **Answer the 12** in section 3. "Yes to all" is enough.
2. **Yak, today:** yes to pressing "Send to the client" on Yak cards 20 and 21 and turning Rob's 16 "Approved!" notes into approvals [V: r8/pipeline-review.md:341].
3. **Shopify:** open the app on the Quickstart dev store and approve the new permissions. Then say yes to "Mark resolved" on both issues and "Submit fixes" [V: r8/shopify-submit.md:11-15]. The IP allowlist Save is yours too, after AS132892 is tested [V: r8/shopify-submit.md:26-32].
4. **Amazon:** send the Lucky invite (30 seconds), or type "yes, send the Lucky invite". Give the business address and phone for the free Ads API form. Decide if Lucky runs Amazon ads at all [V: r8/amazon-done.md:133-135].
5. **Ask people:** send Hamza the 10 questions (draft in r8/amazon-data.md Part 6). After Cyber Monday ask Floyd to connect Seller Central inside Triple Whale. Ask Ravo and William if they still need Frame to make video.
6. **Goal numbers only you know:** Grunk's real margin, a November and December plan for the 6 brands with none, the Ice & Gold CAC you meant [V: r8/settings-goals.md:319].
7. **Radhesh:** does he get a Locus login, and which brands he runs now [V: r8/google.md:330-331].
8. **Tags:** give Ahsan half a day for the 50 ad spot check per brand [V: r8/creative-research.md:285].
9. **The name:** buy the Locus domain and pick the logo mark [V: r9/look-study.md:7, 14].
10. **During the build:** yes or changes on each screenshot batch, the flip, the one Slack line to the team, and the yes for clients on Dec 1.

---

## 8. LATER (deliberately not in this build)

- The War Room card redraw and anything else inside `desk.js`.
- Results per offer (first thing after Black Friday, while the numbers are fresh).
- Google: Merchant Center feed status, products report, change history saved past 30 days [V: r8/google.md:318-321].
- Amazon: the Ads API build, the Selling Partner app, search share, exact fees [V: r8/amazon-data.md:153-179].
- TikTok beyond totals. Loading ads to Google, TikTok or Amazon from Locus.
- Our own pixel, and turning Triple Whale off for a brand.
- Pins that follow a person across devices. Mobius > Money > Billing detail.
- Email: experiments, forms, who unsubscribed, flow map.
- An agency Amazon or TikTok page (until a second brand spends).
- A report builder, scores and grades on ads, a chat box on research pages [V: r8/creative-research.md:263-266].
- Reviewer groups, passcodes or a client login for review links [V: r8/pipeline-review.md:351].
- Old menu, old page ids and the v4 flag removed (Dec 15).

---

## Not verified, in one place

- That each mock matches its menu line. Mocks were matched by file name and a text search, not opened as pictures.
- That MeetingTeam and MeetingTeamMeta draw all six meeting screens. Only the words Promises, Pipeline, Learned and Parking lot were found in them.
- That Look A can be applied to the other 60 mocks by tokens alone.
- Every size, and how many stages fit in a day.
- That every page marked "copy: today's page" renders inside the new frame unchanged (carried from round 6).
- Whether the 3 commits left on the War Room branch matter to the live check-ins.
- Which code the live workers run today.
- `r8/reports-agenda.md` was named in the task and is not in the folder.
