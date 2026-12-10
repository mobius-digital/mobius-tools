# Round 2: what ad and creative tools call things, and what that means for the Locus Ads + Creative labels

Date: 2026-11-23. Scope: the Ads and Creative groups of the menu in `gameplan.json` (agency rows at `gameplan.json:53-61`, brand rows at `gameplan.json:102-117`, renames at `gameplan.json:138-149`). This adds to `market.md` section 3.1 (`market.md:204-229`) and the "unclear labels" table (`gameplan.md:238-262`). It does not repeat them.

How to read the evidence tags:
- **[help]** = the vendor's own help page, read today. Labels are quoted as the page gives them.
- **[site]** = the vendor's own marketing or product page, read today.
- **[search]** = a search summary of vendor pages. Less sure. Treat wording as close, not exact.
- **[guess]** = my judgment. No source.

What I could not read: I have no login to Motion, Foreplay, Madgicx, Birch, Pencil or Smartly, so their labels come from public help pages and product pages, not from the live app. Triple Whale's help pages returned 403 today, so Triple Whale is [search] only. Atria: Mobius has a connector, but the workspace is **out of credits** today ("This workspace is out of credits, so list_ad_accounts could not run", Atria MCP, 2026-11-23), so I could not read Mobius's own Radar. Atria labels below are from its help pages.

---

## 1. Verbatim labels, per tool

### Meta Ads Manager

| Idea | Meta's label | Source |
|---|---|---|
| List of recommended changes | "Opportunity score" with "recommendations" under it, on "Account Overview" and above the campaigns table. An "Actions" column can show recommendations per row. You "apply" or "dismiss". Dismissed ones move to a "Dismissed" tab. | [help] https://www.facebook.com/business/help/804913634782260 , https://www.facebook.com/business/help/1729106371347026 |
| Log of changes | "Activity history" (side panel). Filters: "Activity types" and "Changed by". Activity types: Account, Ads, Ad sets, Audience, Bid, Budget, Campaigns, Run status, Schedule, Targeting. The older full page is "See history" (menu item "View history") with columns "Activity", "Activity details", "Item changed", "Changed by", "Date and time". | [help] https://www.facebook.com/business/help/289211751238030 , https://www.facebook.com/business/help/382041259713204 |
| What is running now | The "Delivery" column. Statuses: "Active", "Off", "Scheduled", "In review", "Processing", "Preparing", "Learning", "Learning limited", "No ads", "Ads off" / "Ad set off", "Completed", "Rejected". Meta's own plain words for the toggle are "on" and "off". | [help] https://www.facebook.com/business/help/650774041651557 |
| Uploading new ads | "Import" and "Export" (the "import/export icon", then "Ads" below "Import"). Imported ads land as "drafts" that you "publish". | [help] https://www.facebook.com/business/help/261309361378237 , https://www.facebook.com/business/help/1552289101641057 |
| Per-ad results | The "Results" column. Help article title: "View results on your ad in Meta Ads Manager". | [help] https://www.facebook.com/business/help/289211751238030 (linked title), https://www.facebook.com/business/help/112167992830700 |
| Creative tests | "A/B test" (toolbar button), the "Experiments" tool ("Create test", "A/B testing", "Get started"), and "determine a winner". A newer "Creative Testing" section in the ad editor with a "Set up test" button. | [help] https://www.facebook.com/business/help/1159714227408868 , https://www.facebook.com/business/help/3506622486044209 ; "Creative Testing" / "Set up test" is [search] https://www.jonloomer.com/meta-creative-testing/ |

### Google Ads

| Idea | Google's label | Source |
|---|---|---|
| List of recommended changes | "Recommendations" (under "Campaigns"). "Optimization score". Buttons "Apply" and "Apply all"; you can "dismiss". Google also uses the phrase "Proposed changes". Auto mode is "auto-apply". There is a "Results" tab that shows what applied recommendations did. | [help] https://support.google.com/google-ads/answer/3416396 |
| Log of changes | "Change history" (in the "Campaigns" menu). Column "User". | [help] https://support.google.com/google-ads/answer/19888 |
| What is running now | No special page. Campaign status in the table. Not researched further. | [guess] |
| Uploading new ads | Not confirmed today (the search did not return the Tools menu). From memory it is "Bulk actions" > "Uploads". | [guess] |
| Creative tests | "Experiments" > "All experiments". Types: "ad variations", "custom experiments", "video experiments". Views "Cards" and "Table". Results values "In Progress", "Undecided", "Unavailable". Newer: "Experiment Center". | [help] https://support.google.com/google-ads/answer/10682377 ; Experiment Center [search] https://support.google.com/google-ads/answer/16856494 |

### TikTok Ads Manager

| Idea | TikTok's label | Source |
|---|---|---|
| Top menu | "Dashboard", "Campaign", "Tools", "Analytics" | [search] https://ads.tiktok.com/help/article/tiktok-ads-manager-intro |
| List of recommended changes | "Recommendation Center" (Tools menu, under "Management"). A "Recommendations" section on the Dashboard with "View all". A "Delivery optimization" column on the Ad group and Ad tabs that shows the suggestion on the row. | [help] https://ads.tiktok.com/help/article/access-recommendations?lang=en |
| Log of changes | "Log" (a link on the Dashboard under "Today's Spends", and on each campaign, ad group and ad). Help title "View Change Logs". Fields: Time, Object name, type and ID, Activity, Activity details, Operator. | [help] https://ads.tiktok.com/help/article/change-logs?lang=en |
| Uploading new ads | "Bulk Import & Export" > "Import Ads" (under Campaign) | [search] https://ads.tiktok.com/help/article?aid=10000490 |
| Creative tests | "Split test" (toggle "Create a split test"), managed in "Experiment manager" under Analytics | [search] https://ads.tiktok.com/help/article/about-split-testing-in-experiment-manager |

### Motion (motionapp.com)

| Idea | Motion's label | Source |
|---|---|---|
| Per-ad results | Reports. Three types: "Launch report", "Top performing report", "Comparative analysis report". A 2025 video calls them "Launch Analysis", "Top Ads", "Comparative". Controls: "Folders", "Create report", "Group by", "Save", "Duplicate". | [help] https://help.motionapp.com/en/articles/8757186-how-reports-work-tips-tricks-in-motion ; video names [search] https://motionapp.com/library/talk/cracking-the-black-friday-code-5-crucial-marketing-reports-you-need/ |
| Creative tests | The "Launch report" is the test view: new ads by launch date. No page called tests. | [help] same page |
| Tags | "AI tags": "Messaging angle", "Asset type", "Visual format" | [help] same page |
| Reference ads | "Inspo" | [site] https://runneth.com/llm-info |
| Recommended changes, change log, live now, uploading | None. Motion does not write to the ad account. | `market.md:65` |
| Note | Motion's `llm-info` page now redirects to a new product called "Runneth" with "Routines" and "Deliverables". Motion looks to be moving from report pages to an AI worker. Guess: watch, do not copy names. | [site] https://runneth.com/llm-info |

### Atria

| Idea | Atria's label | Source |
|---|---|---|
| Menu | "Raya", "Radar", "Inspo", "Boards", "Launch", "Reports", "Analytics", "Brand World" | [help] https://intercom.help/atria-e5456f8f6b7b/en/articles/12454857-what-is-atria-and-how-to-get-started |
| List of recommended changes | "Radar" (path "Analytics → Radar"). Tabs: "Winners", "High iteration potential", "Iteration candidates". Buttons on an ad: "Scale" and "Iterate". Letter grades for "Hook", "Retention", "Click-through rate", "Conversion". | [help] https://intercom.help/atria-e5456f8f6b7b/en/articles/16845172-what-is-radar |
| Uploading new ads | "Launch" (help title "How to launch ads") | [help] same two pages |
| Correction to round 1 | `market.md:68` says Radar's piles are "scale, iterate, leave alone". The real tab names are "Winners", "High iteration potential", "Iteration candidates". "Scale" and "Iterate" are buttons. There is no "leave alone" tab in the help page. | [help] radar article above |

### Foreplay

| Idea | Foreplay's label | Source |
|---|---|---|
| Products | "Swipe File", "Discovery", "Spyder", "Lens", "Briefs" | [help] https://help.foreplay.co/articles/9877831-wtf-is-foreplay |
| Per-ad results | Lens: "Dashboard", "Top Performing Reports", "Comparison Reports" | [help] same page (sidebar) |
| Creative tests | Lens: a "Creative Tests" tab. You set a "Launch Window", "Define a Scaling Metric", "Define a Winning Metric", "Define Losers". Ads are then sorted into losing, scaling and winning. Example settings: "Last 14 days", "Spend > $100", "ROAS ≥ 1.5". | [help] https://help.foreplay.co/articles/5922681-creative-tests |
| Reference ads | "Swipe File" with "Folders & Boards" | [help] first page |

### Madgicx

| Idea | Madgicx's label | Source |
|---|---|---|
| List of recommended changes | "AI Marketer". Each recommendation has a "Launch" button (phone: "Swipe to Launch", "Dismiss Task"). Tabs "Completed" and "Dismissed", with "Reopen" on a dismissed one. Phone views "Stats" and "Storyline" (the reasoning). "Edit Settings". | [help] https://academy.madgicx.com/lessons/how-to-use-ai-marketer |
| Per-ad results | "Creative Insights" | [site] https://madgicx.com/llm-info |
| Uploading new ads | "Ads Launcher" (nav label) | [site] same page |
| Other | "Ads Manager 2.0", "Automation", "Alerts", "One-Click Report", "Copilot" | [site] same page |

### Birch (was Revealbot)

| Idea | Birch's label | Source |
|---|---|---|
| Top menu | "Rules", "Stage", "Explorer", "All features" | [site] https://bir.ch/ |
| List of recommended changes | None. It is rules: "Automate" > "Rules". | [help] https://bir.ch/birch-course/monitoring-rule-activity-logs |
| Log of changes | "Activity" (whole account, kept 90 days) and "Logs" on each rule (kept 30 days). Action types "Paused", "Enabled", "Updated". Log views "All checkings", "Triggered and errors". | [help] same page; retention [search] https://help.bir.ch/en/articles/8858445-can-i-export-rule-logs-or-activity-logs |
| Uploading new ads | "Stage" ("Builds new ads from Drive media by copying existing setups"). The older name in its course is "Launcher". | [site] https://bir.ch/ ; Launcher [search] |
| Per-ad results | "Explorer" (tracks performance, flags fatigue, shows top assets) | [site] https://bir.ch/ |

### Pencil

| Idea | Pencil's label | Source |
|---|---|---|
| Workflow words | "Generate", "Understand", "Briefing", "Scale", "Edit", "Approve", "Launch", "Evaluate" | [site] https://trypencil.com/the-platform |
| Per-ad results | "Insights" (left menu) > "Creatives" and "Tags". Filter "Channels and Campaigns". Button "Sync Now". | [help] https://intercom.help/trypencil/en/articles/10248459-how-do-i-navigate-the-insights-dashboard |
| Uploading new ads | "Launch" ("Direct to Meta, Google & more") | [site] first page |

### Triple Whale

| Idea | Triple Whale's label | Source |
|---|---|---|
| Per-ad results | Was "Creative Cockpit". The help article is now titled "Analyze creative performance with the Creative Analysis dashboard". Views "Card", "Bar", "Line". A "Segments" tab, "Preset", "Group By", "Columns". | [search] https://kb.triplewhale.com/en/articles/6362638-analyze-creative-performance-with-the-creative-analysis-dashboard (page itself returned 403) |

### Smartly

| Idea | Smartly's label | Source |
|---|---|---|
| Suites | "Creative", "Media", "Intelligence" | [site] https://www.smartly.io/all-features |
| Per-ad results | "Creative Insights", "Insights and Reporting Dashboard" | [site] same page |
| Uploading new ads | "Automated Ads" (creates and updates ads from a sheet or feed) | [site] same page |
| Rules | "Optimization Triggers", "Predictive Budget Allocation" | [site] same page |
| Recommended changes, change log, live now | Not named on the public features page | [site] same page |

---

## 2. The pattern, idea by idea

**A list of recommended ad changes.** Meta, Google and TikTok all say "Recommendations" [help, three sources above]. Madgicx avoids a noun and calls the page after the helper ("AI Marketer") [help]. Atria calls it "Radar" [help]. Nobody says "Calls" (already found, `market.md:224`). Nobody says "Suggested changes" either, though Google's own help text uses "Proposed changes" [help].

**A log of changes.** Meta "Activity history", Google "Change history", TikTok "Log" / "change logs", Birch "Activity" and "Logs" [help, all four]. Two words carry it: "history" and "activity". Nobody says "Updates". Nobody says "Changes made".

**What is running right now.** No tool has a page for this. It is a status in a table: Meta "Active", with "on" and "off" as the plain words [help]. So Locus is ahead here. The page is worth keeping, and the name is ours to choose.

**Uploading new ads.** "Launch" is the market word: Atria "Launch", Pencil "Launch", Madgicx "Ads Launcher", Birch's older "Launcher" [help, site]. The ad platforms say "Import" (Meta, TikTok) [help, search]. Birch renamed its tool "Stage", which means "put the ads in place before they run" [site]. That is the same idea as Cole's "load". Nobody says "Load".

**Per-ad results.** The tools say "Creative ..." or "Top performing ...": "Creative Insights" (Madgicx, Smartly), "Creative Analysis" (Triple Whale), "Top performing report" (Motion), "Top Performing Reports" (Foreplay), "Insights" (Pencil), "Explorer" (Birch). Meta itself just says "Results" [help]. A client knows Meta's word, not the tool words. [guess on the last sentence]

**Creative tests.** Platforms: "A/B test", "Experiments", "Split test" [help]. Creative tools: Foreplay "Creative Tests" [help], Motion "Launch report" [help]. The result words are "winner" (Meta, Foreplay, Atria), "scaling" and "losers" (Foreplay). Nobody uses "judge".

---

## 3. Each Locus label, judged

Scale: KEEP (as good as or better than the market for a client), CHANGE (a better word exists), FIX INSIDE (page name fine, a tab or button under it is not).

### Ads > Suggested changes (`gameplan.json:53`, `:103`). KEEP the name. FIX INSIDE.

- The market noun is "Recommendations" (Meta, Google, TikTok). I would still keep "Suggested changes". Reasons: (1) it pairs with "Changes made", which the gameplan already relies on (`gameplan.json:139`); (2) Google itself calls them "Proposed changes" in its help text, so the phrase is not strange [help]; (3) media buyers know "Recommendations" as the thing Meta and Google push to raise a score, which Meta's own page says "does not reflect your actual or future performance" (https://www.facebook.com/business/help/804913634782260). Locus's list is judged on Triple Whale sales, so borrowing that word would undersell it. Point 3 is a guess about how buyers feel.
- The gameplan's second choice "Moves" (`gameplan.md:242`) has no market support. Drop it.
- **Tabs "To decide / Watching / Done / Settings".** Every tool that lets you say no keeps the no's in their own place: Meta "Dismissed" tab, Madgicx "Dismissed" tab with "Reopen" [help]. Locus has no home for a No. Add a fourth list. Plain word: **"Said no"** (with "Bring back"). Without it, "Done" either hides the no's or mixes them with applied changes.
- **"Watching"** (`gameplan.md:256` already doubts it). Meta's word for the same state is "Learning": too early to judge [help]. Plain version: **"Too early"**. It says why nothing is being asked. The gameplan's second choice "Waiting to judge" is longer and uses "judge" again.
- **"Done"** is fine. Madgicx says "Completed" [help]. "Done" is shorter.
- Buttons: Locus says Yes / No. Meta and Google say Apply / Dismiss, Madgicx says Launch / Dismiss [help]. Yes / No is plainer. Keep.

### Ads > Changes made (`gameplan.json:57`, `:104`). KEEP, with one honest alternative. FIX INSIDE.

- Market words: "Activity history" (Meta), "Change history" (Google), "Log" (TikTok), "Activity" (Birch) [help]. "Changes made" says the same thing in words a client would say out loud, and it mirrors "Suggested changes". Keep.
- If Cole wants the market word, the one to pick is **"Change history"**: it is Google's exact label and still plain. I would not pick "Activity" (vague) or "Log" (the app already has a Change Log id, and "log" is a tech word).
- **Tabs "Ours / Everything (team)"** (`gameplan.md:259` already doubts it). On a page a client reads, "Ours" is unclear: ours is whose? Meta solves this with a filter called **"Changed by"** whose values are a person's name, a rule's name, or "Meta" [help]. Use the same idea: one list, one filter "Changed by: Mobius / Anyone". The gameplan's second choice "By Mobius / All changes" is close; the filter form is the market's and removes a tab.
- Meta's change list also has a second filter, "Activity types" (Budget, Run status, Schedule, Targeting and so on) [help]. A plain version for Locus: "Kind: Budget / On or off / New ads / Other". [guess that four kinds are enough]

### Ads > Live now (`gameplan.json:54`, `:102`). CHANGE, small.

- No tool has this page, so there is no market name to copy. The words the platforms use for the state are "Active" and "on" (Meta) [help].
- The problem is inside our own label: the page is "Live now" and its first tab is "On now", and its other tabs ("Starting soon", "Ended in 7 days", "Everything") are not live now. Two words for one thing, and a page name that only fits one of its four tabs.
- Proposal: page **"Live ads"**, tabs **"Live / Scheduled / Ended / All"**. "Scheduled" and "Completed" are Meta's own status words [help]; "Ended" is plainer than "Completed". The purpose line keeps "as of the last read", which covers the gameplan's worry about over-promising (`gameplan.md:241`).
- If Cole prefers to keep "Live now", then at least rename the first tab from "On now" to "Live" so there is one word, not two.
- Watch one clash: "Scheduled" would then be a tab on both Live ads (the ad set starts later) and Load ads (the ad is due to be loaded later). See Load ads below.

### Ads > Load ads (`gameplan.json:56`, `:107`). KEEP. Smaller fixes.

- The market word is "Launch" (Atria, Pencil, Madgicx, old Birch) and round 1 said keep "Launch" (`market.md:228`). The gameplan moved to "Load ads" because nothing goes live from the page: ads go in paused (`gameplan.json:140`). That reasoning holds up against the market: Birch renamed its own tool from "Launcher" to "Stage" for the same step [site, search], and Meta calls freshly imported ads "drafts" that you then "publish" [help]. So a word that means "in the account, not yet on" has a precedent. "Load" is that word, and it is Cole's.
- It is a team-only page (`gameplan.json:107`, client false), so the client test does not apply.
- It is the only verb in the Ads group. Every other label is a thing ("Suggested changes", "Changes made", "Ad results"). The gameplan's second choice "Ads to upload" (`gameplan.md:243`) fixes that but swaps in a different word. If Cole wants a noun, **"Ads to load"** keeps his word. Low priority.
- Tabs "Ready / Scheduled / Loaded". Rename "Scheduled" to **"Due later"** or "Dated" so it does not collide with "Scheduled" on Live ads. [guess]

### Ads > Ad results (`gameplan.json:105`). KEEP. FIX INSIDE.

- Tool words are "Creative Insights", "Creative Analysis", "Top performing" [site, help, search]. Those are words for strategists. "Results" is Meta's own column name, which is the one word here a client has already seen [help]. Keep "Ad results".
- The gameplan's doubt is that it sits near "Results" and "Reports" (`gameplan.md:244`). Its second choice "Best and worst ads" matches the market's "Top performing" idea and is very plain. I would keep "Ad results" for the page and use the market idea for the first tab (next point).
- **Tab "Gallery"** says how it looks, not what it answers. Motion and Foreplay both name this view "Top performing" [help]. Proposal: **"Top ads"**. ("Card" and "Table" are the market's words for the view switch: Triple Whale "Card", Google "Cards" / "Table" [search, help]. Use them for the toggle, not for the tab.)
- **Tab "By angle"** is fine. Motion's tag is "Messaging angle" [help].
- **Tab "Ready to judge (team)"** (`gameplan.md:258` already doubts it). Nobody uses "judge". The market calls this a test: Foreplay "Creative Tests", Meta "A/B test" and "determine a winner", Motion "Launch report" [help]. Proposal: **"New ad tests"**, with each ad marked **Winning / Losing / Too early**. Those are Foreplay's sorting words plus the "Too early" state from Suggested changes, so one word means the same thing on both pages. The gameplan's second choice "Tests to decide" also works; "New ad tests" says which ads are in it.

### Ads > By platform (`gameplan.json:55`, `:106`). KEEP.

- Analytics tools say "Channels" (Pencil's filter is "Channels and Campaigns") [help]. "Platform" is the word Mobius uses with clients ("Meta, Google, TikTok"), and the tabs under it are the platform names. No better word found.

### Creative > Production (`gameplan.json:60`, `:115`). KEEP. One tab to fix.

- Foreplay calls this stage "Production" (`market.md:76`). Pencil's steps are "Briefing", "Generate", "Edit", "Approve", "Launch" [site]. "Production" is the common noun.
- Tabs "Board / List / Running". "Running" is a third word for live (after "Live" and "On"). Use **"Live"**.

### Creative > Library (`gameplan.json:117`). KEEP.

- "Reference ads" sub tab: the market says "Inspo" (Atria, Motion) or "Swipe File" (Foreplay) [help, site]. Both are trade slang. "Reference ads" is plainer for a client. Keep.

### Creative > Creators (`gameplan.json:61`, `:116`). KEEP.

- None of these eleven tools has a creator page, so there is no market label to test against. "Creators" is the plain word.

### Summary table

| Locus label | Verdict | Change |
|---|---|---|
| Suggested changes | Keep | Tabs: To decide / Too early / Done / Said no / Settings |
| Changes made | Keep ("Change history" if Cole wants the market word) | Replace tabs "Ours / Everything" with a filter "Changed by: Mobius / Anyone" |
| Live now | Change | "Live ads", tabs Live / Scheduled / Ended / All |
| Load ads | Keep ("Ads to load" if a noun is wanted) | Tab "Scheduled" becomes "Due later" |
| Ad results | Keep | Tabs: Top ads / By angle / New ad tests (team) |
| By platform | Keep | None |
| Production | Keep | Tab "Running" becomes "Live" |
| Library, Creators | Keep | None |

One rule falls out of this: **one word per state, everywhere.** Live (not On, Running, Active). Too early (not Watching, Waiting, Learning). Winning / Losing (not Ready to judge). Said no (not Dismissed). [guess that Cole will like the rule; the clashes themselves are in `gameplan.json:102-115`]

---

## 4. Features these tools have that the names point to

These came up while reading the labels. Each is small. None is in the backlog under these words as far as I searched (`gameplan.md`, grep for "Said no", "Dismissed", "Changed by": no hits). I did not read all 50K of the backlog, so check before adding.

1. **A place for No, with "Bring back".** Meta "Dismissed" tab, Madgicx "Dismissed" + "Reopen" [help]. Size S.
2. **"Changed by" on every change, including rules and Meta itself.** Meta's activity history names the person, the rule, or "Meta" [help]. Locus already reads Meta's activity log (`integrations.md:48`, table `activities` at `integrations.md:50`), so the "Anyone" view can show who or what made a change that Mobius did not. This answers "who touched the budget" (it happened 11-17: a cut was reverted "by Mobius Tools 21 min later", per the media buying notes). Size S to M.
3. **"What happened after" on Done.** Google has a "Results" tab inside Recommendations that shows what applied recommendations did [help, link title on https://support.google.com/google-ads/answer/3416396]. Locus could show, on each Done row, the cost per sale 7 days before and 7 days after. Size M. [guess on the 7 days]
4. **The suggestion on the row, not only on its own page.** TikTok shows the suggestion in a "Delivery optimization" column on the ad list; Meta has an "Actions" column [help]. On Live ads, a small "Suggested: turn off" tag on the row would join the two pages. Size S.
5. **The reason as its own view.** Madgicx's phone view has "Stats" and "Storyline" (why it is recommended) [help]. Locus rows already carry a why; a one-tap "Why" fits the phone sheet pattern. Size S.
6. **Test rules the buyer can see.** Foreplay's Creative Tests page shows the four settings that decide the sort: launch window, scaling metric, winning metric, losers [help]. Locus has the same rules in Brand settings > Goals and ad rules. Show the rule in one line at the top of "New ad tests" ("Winning = 3 sales at goal. Too early = under 2x goal spent or under 3 days."). Size S.
7. **Letter grades per ad for hook, hold, click, sale.** Atria Radar [help]. `integrations.md:308` already notes Radar and tagging "exist in Atria and are not pulled". Blocker found today: the Atria workspace is out of credits, so nothing from Atria's analytics can be pulled until credits are added. Cole needs to know that before any Atria work is planned.

---

## 5. What I am not sure of

- Every label for Motion, Foreplay, Madgicx, Birch, Pencil and Smartly is from public pages, not the logged-in app. In-app wording can differ.
- Triple Whale's labels are from a search summary only.
- Google's bulk upload label and its "live now" equivalent were not confirmed.
- "Creative Testing" / "Set up test" in Meta's ad editor comes from Jon Loomer's write-up, not Meta's help page.
- Whether buyers distrust the word "Recommendations" is my guess.
- Whether a client reads "Live ads" better than "Live now" is a guess. It is a good one to put in the mock with both words, the way `gameplan.md:236` already plans.
