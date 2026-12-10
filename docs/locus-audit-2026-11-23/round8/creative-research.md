# Round 8: creative research ("holy cow, I actually use this to research")

Written 2026-11-24. Read only. Nothing in Locus, Meta, Atria or the repo code was changed.
Marks: **[V: source]** = checked today, source named. **[NV]** = not verified: my reading, a vendor's claim, or a number from memory.
Platforms: **Meta only** for our own results. TikTok and Google are named where they matter and nothing was pulled for them.
Real numbers quoted here are Dartee, Oct 25 to Nov 23, taken from round 6 and round 7 (verified there, not re-pulled today).

---

## 1. The answer to Cole

**Yes, there is more data, and most of it is already inside Locus doing nothing.** Round 6 and 7 said "hooks need transcripts, later". That undersold it. Six sources are sitting unused:

| # | Data we already hold or can read today | What it answers | State |
|---|---|---|---|
| 1 | **A video reader that already exists.** The Ideas bot sends a video to Gemini and gets back: the words said in the first 3 seconds, the text on screen in the first 3 seconds, what the hands and body are doing in the first 3 seconds, every beat with a time stamp, every text overlay, the full transcript, the CTA, and "visual moments" (odd prop, zoom, text pop). | Video hook (visual + spoken + text), CTA at the end, length, structure | Built for inspiration videos only. Never pointed at our own ads. **[V: account-health/worker/src/ideas.js:560-564; account-health/CLAUDE.md "Ideas bot": "format, hook verbatim, beats, on-screen text, transcript, people, product role, CTA, pacing, audio"]** |
| 2 | **Our own video files.** Locus can fetch the mp4 of our ads with the page token (it does it to play them). | Feeds source 1 | Built **[V: account-health/CLAUDE.md "Creative assets and real video playback", `adVideoSource`]** |
| 3 | **How far people watch.** 25 / 50 / 75 / 100% watched, average watch time, 3 second views, per ad per day. | Where viewers leave; how many ever see the end card | Stored, drawn nowhere as a curve **[V: account-health/worker/src/worker.js:904-906, 932]** |
| 4 | **The CTA button on each ad** (Shop now, Learn more, Get offer). | CTA button type | Read for ad cards, not stored as a tag **[V: worker.js:4339]** |
| 5 | **The brief behind the ad.** Every launched test is tied to its batch; the verdict and the learning are copied back and one line is written on the angle. | Angle, concept, what we were testing, and whether it won | Built in October **[V: account-health/CLAUDE.md "Launch to Meta": p_launch, p_br_adtag, "Judged -> learning filed"]**. No screen shows it as research. |
| 6 | **Competitors.** Meta's Ad Library answers from this workspace's Meta connector: US commercial ads, with page, headline, start date and a link to the ad. Atria's library is wired into Locus. A competitor list per brand exists. | What others run, how long, what they just launched | Ad Library: **[V: called today, "golf belt", US, active: 1,213 ads, 5 returned with page name, link title, delivery start time, snapshot link]**. Atria in Locus: **[V: atria.js:13, 272]**. List: **[V: profit/worker/src/brand.js:53 `p_br_comp`]** |

Also real and unused for research: placement and age x gender per ad **[V: account-health/CLAUDE.md `/api/ad-breakdown`]**, visits and carts per ad from Triple Whale (round 6) **[V: round6/creative-analysis.md:48-51]**, first click vs last click role (round 7) **[V: round7/creative-review.md:32]**, the post purchase survey reader **[V: account-health/CLAUDE.md survey.js; no brand has a key yet]**.

**"Or is that something the app suggests based on the context?" Both, in a fixed order of trust:**

1. **What the team wrote** (the brief: angle, concept, what we are testing, creator). Never re-guessed by AI.
2. **What Meta says** (video or still, length, CTA button, placement, watch depth). Facts.
3. **What AI reads off the ad itself** (first 3 seconds, the spoken line, the words inside the image, the type of picture, the end card). Picked from a fixed list per field, never invented, fixable by hand.
4. **What Locus AI notices across ads** ("Locus AI noticed ..."). Always with the ads shown as proof. A suggestion, never a result.

Charts come from 1 to 3. Findings come from 4. A test is the only thing that makes a finding a fact.

---

## 2. What is wrong today (said plainly)

1. **The hook tag is wrong for every video.** It is made from the cover frame and the ad copy, not from the first 3 seconds or the spoken line **[V: creative.js:80 "You see its cover image (for a video, the first frame Meta shows) and read its copy"]**. Any "which hook works" chart built on it would be fiction.
2. **The words inside the image are not read at all.** The tag only says none / light / heavy **[V: round7/creative-review.md:52]**. Cole asked about in-image headlines and CTAs. Today Locus cannot name one. Meanwhile the Copy tab spends its space on primary text, which matters least.
3. **The charts measure the offer and call it the creative.** "Still beats video" and "Offer copy 2.01x" are the same 10 BOGO stills counted four ways **[V: round6/creative-analysis.md:286; round7/copy-visuals.md:105]**.
4. **Research ends on the page.** No screen has a button that turns "this works" into a brief. The loop pieces exist (Strategist `create_brief`, production cards, Launch to Meta, verdict back on the test) **[V: account-health/CLAUDE.md]** and nothing joins them.
5. **Nothing remembers.** Lessons live in Cole's head, in call notes and in one line on an angle. A new strategist cannot ask "what have we learned about Dartee video openers".
6. **AI re-guesses what a person already wrote.** 17 of Dartee's top 34 sales ads have no angle because the angle comes from a batch number in the ad name **[V: round6/creative-analysis.md:31]**.
7. **Competitor research is outside Locus**, in Atria, which is **out of credits today** **[V: Atria connector answered "This workspace is out of credits" to a read call today]**.
8. **Tag accuracy has never been checked by a person** **[NV: carried from round 6; still true as far as I can see]**.

---

## 3. What the best tools give a strategist

All vendor claims unless marked. I could not open any of these products signed in.

| Tool | The reports | The visual | Insight to brief |
|---|---|---|---|
| **Motion** | AI tags (hook tactic, visual format, messaging angle, headline tactic, offer type). "Comparative analysis" groups ads by any tag. Three ready hook recipes: "Hook Opportunities" (hook score under 60, convert score over 60, video only), "best hook tactics" (compare tactics on thumbstop and first frame retention), "Best Hooks". Hook score = first frame retention + thumbstop, "60 is average". AI tags are Meta only. | Bar per group with the ads' pictures under it; card view with the words on top | The strategist reads it and writes the brief elsewhere. Advice on the page: swap weak hooks for proven ones, test variations. **[V: help.motionapp.com article 8757799, fetched today; motionapp.com FAQ via search]** |
| **Atria** | Raya tags 10 things per asset: theme, emotions, persona, core desire, USP, key message, **visual hook**, offer type, media format, production quality. Tagging only covers the 20 highest spend creatives each time someone opens the view. USP and key message are near unique per ad, so they do not group. Radar sorts 90 days of ads into winners / high potential / iterate, with scale, iterate or kill advice and A to D grades. | One bar chart per tag type; Radar lists | "Iterate" button makes variants. **[V for the 10 tags, the top-20 coverage and the grouping warning: Atria's own connector description in this session; NV for Radar: Atria blog and a podcast summary]** |
| **Foreplay** | Spyder (competitors): every new ad saved, "creative tests" (ads launched together, bundled), landing pages by share of ads, lifespan timeline, hooks transcribed and listed. Lens (own account): creative scores, comparison reports, top hooks. Spyder and Lens are not on the cheapest plan. | Timeline of each ad's life; hook list | Separate Briefs product; the page does not show the join. **[V: foreplay.co/spyder-ad-spy fetched today; NV: Lens details, pricing from a competitor's blog]** |
| **Triple Whale Creative Cockpit** | Group by ad, image, video or copy; segments you build. Its 13 AI tag columns are empty for Dartee. | Cards and tables | None. **[V for the empty columns: round6/creative-analysis.md:52; NV for the rest]** |
| **MagicBrief** | Ad library, storyboards, brief builder, analytics. One source says it shut down on July 31, 2026 after Canva bought it; others still describe it as live. | Storyboard of key frames | Its whole point was library to brief. **[NV: single competitor source for the shutdown]** |
| **Meta Ads Manager** | Breakdown > Creative > Media (each image and video inside flexible ads). Breakdown > Dynamic creative element > text, headline, description, CTA. No combinations. A Creative Testing section on the ad edit screen. | Table only; charts are not supported with the creative breakdown | None. **[NV: fitsmallbusiness, ppc.land and Jon Loomer via search; not opened in Ads Manager today]** |
| **Meta Ad Library** | Any brand's live ads, start date, versions. No spend, no results for commercial ads. The public API returns commercial ads only for the EU and UK. | Gallery | None. **[V that this workspace's Meta connector returns US commercial ads: called today. NV for the API limit: third party guides via search, Meta's reference page not opened]** |
| **TikTok Creative Center** | Top Ads (high performing ads by industry, region, objective), Keyword Insights (words used in ads with average CTR), Creative Insights / patterns (video styles, selling points, visual elements). Paid ads only. Website; I found no feed Locus could read. | Gallery with a second by second chart on some ads | None. **[NV: TikTok help pages via search summary; the one page I fetched did not cover Creative Insights]** |

**What they all share, and where they stop:**

- Every one of them leads with **the ad itself next to its number**. Not a table. That is the "holy cow" part and it is cheap.
- Motion's best idea is the **named recipe**: "great hook, weak sales" is one click, not a report you build. Locus should open already cut that way.
- Foreplay's best idea is **"ads launched together"**: a competitor's batch is their test, and the ones still running two months later are what won. That is the only honest competitor signal.
- **None of them know the brief.** They tag from the outside. Locus knows what the ad was meant to test and who made it.
- **None of them close the loop.** Insight, then you leave the tool.
- **None state a minimum sample.** Atria says so itself: buckets overlap, and coverage is partial **[V: Atria connector description]**.

So the plan is not "match Motion". It is: same gallery quality, plus the brief, plus the loop, plus honesty about sample size.

---

## 4. Question by question: chart, AI finding, or not knowable

"Show at" = the least data before a number appears. "Call it at" = the least before Locus says one side wins. Floors are round 6's **[V: round6/creative-analysis.md section 8]**, which are rule of thumb maths, not tuned to our accounts **[NV]**.

| Cole asked | Verdict | Data | Number it is judged on | Show at | Call it at |
|---|---|---|---|---|---|
| **Video hook, what is on screen in the first 3 seconds** | **Chart + gallery.** The strongest thing we can build. | New: run our own videos through the existing video reader once each; store first-3-second visual, on-screen text, and a hook type from a fixed list | Hook rate (3 second views / impressions). Then hold rate and cost per sale beside it, never instead of it | 2,000 impressions per video (about $50 to $80 of spend at Dartee's prices **[V: round7 table 3 rows 28, 29: $136 = 3,833 impressions]**) | 3+ videos and 10,000 impressions per hook type |
| **Video hook, the first spoken line** | **Chart + gallery.** Same pass. | Transcript's first line, verbatim, plus an opening type (question, claim, problem, offer, story, no speech) | Hook rate | Same | Same |
| **Static: what kind of picture** | **Chart when same offer only; AI finding otherwise.** | Exists (`ad_tag`: format, person, product role, offer) **[V]**. Add: which product, how many, setting | Click rate first (5,000 impressions). Cost per sale only where orders allow | 5,000 impressions; 10 orders for a cost per sale | 30 orders and 5 ads per side, inside one offer and one window |
| **Headline inside the image** | **AI finding with examples. Chart only on click rate, and only as a hint.** | New: read the words off the image (same cheap picture pass), store the headline verbatim and a type (offer, product name, claim, question, proof, none) | Click rate. The picture and the words are one object, so across different pictures this is a pattern | 5,000 impressions | Only from a pair: same picture, two headlines. Studio already makes word-only variations of a base ad **[V: memory note creative-engine, 2026-09-27; NV that pairs can be matched in data]** |
| **CTA on a static (button or line in the image)** | **AI finding. Mostly not knowable as a chart.** | New: CTA text in the image (none / shop now / deadline / code / other) from the same pass | Click rate | 5,000 impressions | Pair test only. Across ads, "has a button" travels with "is a sale ad" |
| **CTA button under the ad** (Shop now, Get offer) | **Not knowable until we vary it.** | Exists **[V: worker.js:4339]** | Click rate | n/a | If nearly every ad uses Shop now there is nothing to compare **[NV: mix not counted today]**. A real split test settles it in a week on click rate |
| **CTA at the end of a video (end card)** | **Not knowable from results. AI finding only, and Locus must say why.** | End card text and type from the video reader; share of viewers who reach the end from `video_p100` **[V: stored]** | None that is fair. Meta does not report clicks by second | n/a | Never across ads. The page shows one honest line per video: "X% of people who saw this ad reached the end card." If that is a few percent, the end card cannot move the ad. Only a recut (same video, two endings) tests it, and only on the two or three biggest videos |
| **Format** (video, still, carousel; 9:16 or 4:5; UGC, studio, graphic) | **Chart**, with the same-offer switch on by default | Exists (Meta's media type + AI format tag) | Cost per sale against goal; click rate when thin | 10 orders | 30 orders and 5 ads per side |
| **Length** | **Chart on hold, AI finding on sales.** | Video length from Meta **[NV: not checked that Locus stores it]**; watch depth **[V: stored]** | Hold rate and "where they leave", by length bucket (under 15s, 15 to 30, 30 to 60, over 60) | 2,000 impressions per video, 5 videos per bucket | Hold: 10,000 impressions per bucket. Sales by length: almost never enough |
| **Creator** | **Chart per creator on hook rate; cost per sale only for creators with their own ad set.** | Creator as a real field written at launch (today it is guessed from the ad name **[V: round7/creative-review.md:56]**) | Hook rate, click rate, then cost per sale | 2,000 impressions | 10 orders to show a cost per sale. Most creators never get there; the scoreboard stays in Trybe, this is only a cut |
| **Angle** | **Chart.** The backbone of the page. | Angle from the brief (trust level 1); AI fills only ads with no brief, from the brand's own angle list | Cost per sale against goal | 10 orders | 30 orders. Plus the test verdicts already filed **[V: Launch to Meta]** |
| **Offer** | **Timeline, not a bar chart. AI finding.** | Calendar + season phases + the offer tag | Store MER and Meta cost per sale per offer period | Any period of 7+ days | Never as a fair fight: offers run one after another, in different weeks. Shown as "what happened when", with that sentence under it |
| **Landing page** | **Chart.** Designed in round 6. | Triple Whale visits, carts, orders per ad per page **[V: round6]** | Add to cart rate, then visit to order | 300 visits and 5 orders | 2,300 visits per side for a 2x gap |
| **Competitor ads** | **Never a performance chart. Gallery + AI read.** | Ad Library (what is live, since when), Atria (transcripts, tags), their landing pages | Days running, number of versions, what launched together, what is still live from an old batch | 1 ad | Nothing is "called". Long running is a sign it pays them, not proof **[V: the Ideas bot prompt already says exactly this, ideas.js:780]** |

Three more things the data supports that Cole did not ask for and should have:

- **Where they leave.** Join the watch depth (25 / 50 / 75%) to the beats with time stamps from the video reader: "Half the viewers are gone by 0:06, which is when the talking starts." One line per video on its card. Second by second curves exist in Meta's API **[NV: `video_play_curve_actions`, from memory, not in the repo: grep found none]**.
- **Opener or closer.** Round 7's finding stands: 47% of first click orders came from ads that are off, mostly UGC video **[V: round7/creative-review.md:22]**. Every research view needs an "opens journeys / closes them" cut or the team will keep making closers.
- **Placement.** Hook rate in Reels is not hook rate in Feed. The breakdown exists per ad **[V: `/api/ad-breakdown`]**. Compare hooks inside one placement or say that it was not done.

---

## 5. Small accounts: when the numbers cannot carry it

Be straight about this on the page itself. Three tiers by Meta orders a month (Triple Whale):

| Tier | Who (rough, **[NV: not counted today]**) | What the page leads with |
|---|---|---|
| **300+ orders** | Lucky in season | Charts on cost per sale for 2 to 4 groups per question. Findings are a bonus. |
| **80 to 300** | Dartee (about 160 to 240 **[V: round6:21, round7:150]**), Grunk, Bonk | Charts on hook rate, click rate and add to cart rate. Cost per sale only at the top level (angle, format). Findings and examples do most of the work. |
| **Under 80** | Yak, VetriPaws, small months for anyone | **No outcome charts.** The product is: the hook gallery (hook rate needs only impressions), the AI read with ads as proof, competitors, and what the other Mobius brands learned. |

Rules that keep it honest:

1. **A number under its floor is grey and says "Only 7 orders. Too early to say."** (round 7's wording **[V: round7/copy-visuals.md section 6]**).
2. **A finding must show at least 3 ads as proof**, as thumbnails you can play, and says what it is: "A pattern across 6 ads, not a test."
3. **Findings never use a number under its floor as the reason.** They may use hook rate, click rate, watch depth and what is visibly in the ads.
4. **Agency-wide patterns.** Score every ad against its own brand's median (hook rate 1.4x this brand's normal), then pool across all brands. "Hands only openers run under their brand's normal on 5 of 6 brands" is a real sentence a 30 order brand can use. This is a proposal; whether patterns hold across brands is **[NV]**.
5. **For small brands the test is the product.** One clean test a month on hook rate or click rate (cheap) beats twelve charts.

---

## 6. The Hook bank

A gallery, not a report. Video only (stills get their own "first look" row in Ad type).

**One card per opening** (not per ad: one video in four ad sets is one card):

1. **The first frame, big**, and it plays the first 3 seconds on hover or tap. Muted with the on-screen text visible.
2. **The first line said**, in quotes, verbatim. "No speech" when there is none.
3. **The text on screen** in the first 3 seconds, verbatim, smaller.
4. **One chip**: the hook type (from the fixed list). One chip only.
5. **Hook rate as one bar** against this brand's normal, with the count: "36%, brand normal 23%, 12,519 views" **[V: 418-43 Video, round7 table 3 row 6]**.
6. **Two small numbers**: hold rate, cost per sale against goal (grey when thin).
7. **"Where they leave"**: one line.
8. **Used in N ads** (link), creator name if any, opener or closer tag if earned.
9. **Two buttons**: "Use this hook" (adds it to an idea, section 7) and "Recut" (opens a brief for a new body on this opening).

**Four ready shelves along the top, each one click, no report builder:**

- **Best openers**: hook rate top third, at least 2,000 views.
- **Great hook, weak sales**: hook rate top third, cost per sale over goal. The recut list. Today that is 418-43 Video (36%), Branson Huelsing (40%), 3005-3 Hozzle and Hack (38%) **[V: round7 table 3 rows 6, 17, 28]**.
- **Sells but nobody stops**: cost per sale on goal, hook rate bottom third. The "new first 3 seconds" list.
- **Saved from others**: competitor and inspiration openings. Same card, no results, "Running 94 days" instead of a bar.

Above the shelves, one chart: **a bar per hook type**, hook rate, with the three best first frames under each bar. Under it one grey line: "Judged on hook rate. Feed and Reels mixed."

**Cost:** the video reader is about half a cent per short video **[NV: estimate in the memory note idea-to-brief]**. Dartee had 158 video ads with spend in 30 days **[V: round7 table 1]**, fewer as unique videos. Under a dollar to read a brand once, then only new videos.

**Do not ship it from cover frames.** Round 6 said this and it still holds.

---

## 7. The loop: an insight becomes a brief in one click

```
What works  ->  Idea  ->  Brief  ->  Production  ->  Live  ->  Result back on the card  ->  Learned
```

Every finding, every hook card, every chart bar, every competitor ad and every pair has the same button: **"Brief this"**.

| Step | What happens | Exists today? |
|---|---|---|
| **1. Brief this** | Opens an Idea sheet from the bottom (in-app, not a new page), already filled: the angle, the concept in one line, **what we are testing and the test type** (angle / concept / iteration, the team's own framework), the proof ads attached as thumbnails, hook lines to reuse, the landing page, the number it will be judged on and the floor. The strategist edits and taps "Make the brief". | Framework and brief writer: yes **[V: account-health/CLAUDE.md, strategist.js `create_brief`, Ideas bot]**. The button and the pre-fill: no |
| **2. Brief** | Written by the Strategist with the brand brain. Lands as a production card. Carries the id of the finding it came from. | Card + Asana brief: yes. The "came from" link: no |
| **3. Production** | The card moves as it does today. The research page shows "In production: 2 briefs from this finding". | Yes, minus that line |
| **4. Live** | Launch to Meta names the ad with the test number and ties the ad to its test. | Yes **[V: launch.js, p_launch, p_br_adtag]** |
| **5. Result back** | When the ad clears its wait window (2x goal spent and 3 days, the ad call rules) the card gets its result against the floor it named up front: "Tested: question opener vs claim opener. Hook rate 34% vs 22%, 11,000 views each. Likely real. Cost per sale: too early." Fired by the event, not a timer. | Verdict and learning are copied to the test and a line to the angle **[V: "Judged -> learning filed"]**. Not shown on the card, not judged against a floor |
| **6. Learned** | The strategist taps Proven / Not proven / Too early. That writes one line to the Learned log (section 8), and the original finding now shows "Tested Nov 30: proven". | No |

Two rules:

- **The AI suggests, a person decides.** Nothing is briefed, launched or logged as learned without a tap. (Cole 10-08: do not add automation that hides judgment.)
- **A brief names its number before it ships.** If the brief cannot say what it is testing and what it will be judged on, the Idea sheet says so in red. This is the one place the app should be strict.

---

## 8. "Learned" (the log per brand)

One feed per brand, newest first. Each line is one sentence a strategist would say out loud.

| Field | Example |
|---|---|
| The lesson | "Naming the belt next to the offer beats the plain offer line." |
| How we know | **Test** / **Pattern** (6 ads, 49 vs 67 orders) / **Rule from the client or Cole** / **Seen at a competitor** |
| Strength, in words | Proven by test / Likely / A hunch |
| Proof | Thumbnails of the ads; the numbers with their dates |
| Who and when | "Ahsan, Nov 24" |
| What it led to | Briefs made from it, with their results |
| Still true? | Flagged when a newer result goes the other way. Never deleted, only marked "overturned Dec 12" |

- **Top of the tab: "Open questions"** = tests running now, each with a progress bar to its floor. This replaces a separate Tests tab.
- **"Learned this month"**: the top 5 lines of the month, used as is on the Monday team meeting page and the client's monthly page (client sees lessons, never the internal who and why).
- **It feeds the AI.** The brand brain already carries the angle library with results **[V: account-health/CLAUDE.md "Brand brain"]** and the Strategist has a facts memory where a new fact on a topic replaces the old one **[V: account-health/worker/src/stratmem.js:1-25]**. Learned lines should be written through that same memory, not a new store, so every brief, Studio batch and Strategist answer reads them. Whether its 40 facts per brand cap fits is **[NV]**.
- **Seed it on day one** from what is already known, so the tab is never empty: the test verdicts already filed, plus rules like "no AI people", "18k gold PVD", Cole's no-minimum-spend rule.

---

## 9. Competitor research inside Locus

**What is knowable about a competitor:** what is live, since when, how many versions, what launched together, what they stopped, where it sends people, the first 3 seconds and the words. **What is not:** spend, results, who saw it. The tab says that once, at the top.

**The tab (What works > Competitors):**

1. **Who we watch**: 3 to 6 brands per client, from the list that already exists (`p_br_comp`), editable on the tab.
2. **"New this week"**: the ads each one launched in the last 7 days, grouped by brand, as the same card used everywhere (first frame, first line, words in the image, headline).
3. **"Still running"**: their oldest live ads, longest first, with days running. This is the shelf worth studying.
4. **"Launched together"**: ads that started the same day = their test. Which of the batch is still live a month later = what won.
5. **One AI read per competitor per week**, with the ads as proof: "Locus AI noticed: 7 of their 9 new ads open on a hand pulling the belt tight. None name a price. All send to a quiz page."
6. **Buttons on every card**: "Save to hooks" (goes to the Hook bank's "Saved from others" shelf) and "Brief this" (the Idea sheet, with "steal the shape, not the brand" pre-set).

**How Locus gets the ads, honestly:**

- **Atria** is already wired in (`search_library_ads`, transcripts, tags) **[V: atria.js]** and is the cheapest path to a feed. It is out of credits today **[V]**.
- **Meta's Ad Library** answered from this session's Meta connector **[V]**. Whether the Locus worker can call the same thing on a schedule is **[NV]**; Meta's public API is reported not to return US commercial ads **[NV]**.
- **TikTok Creative Center**: a link out per brand's category. No feed **[NV]**.
- Saved inspiration (links, images pasted by the team) already has a home on Make > Inspiration **[V: profit/worker/src/inspo.js:1-11]**. It stays there. Competitors is the automatic feed; Inspiration is what people saved by hand. A competitor ad saved from the tab shows in both.

---

## 10. Final tab list (no overlaps)

### Creative > Creative review (one page, no tabs)

"What is every creative in the account doing right now?" Live ads, this month, for the buyer and the strategist.

| Row | One line |
|---|---|
| The read | Three sentences from Locus AI on the live account, with "Why?" showing the ads it used. |
| The mix | Share of spend by video / still and brand / creator, each with cost per sale. |
| The role map | Every creative placed as opener, closer or both, plus "opened journeys, now off". |
| The gallery | One card per creative with the three counts and the call; each card has "Brief the next version". |

It shows **no patterns across ads and no lessons**. Those live in What works.

### Creative > What works (7 tabs, in the order a shopper meets an ad)

"What have we learned that goes into the next brief?" 60 to 90 days, for the strategist.

| Tab | One line | Judged on |
|---|---|---|
| **Learned** | The log of lessons per brand, open tests on top, "learned this month". The page opens here. | n/a |
| **Hooks** | The gallery of real first frames and first lines with results, and the four ready shelves. Video only. | Hook rate, then hold |
| **Ad type** | Video or still, what kind of picture, who is in it, which product, how long, creator or brand. One question per row with the ads under each bar. | Cost per sale; click rate when thin |
| **Copy** | Every word: headline inside the image, CTA in the image and at the end, headline under the ad, primary text. "Same picture, different words" pairs first. | Click rate, checked against cost per sale |
| **Angles** | Each angle's score and test history, "have we tested this before", and the offer timeline. | Cost per sale against goal |
| **Landing pages** | Each ad against the page it sends to; "gets the click, loses the sale". | Add to cart, visit to order |
| **Competitors** | What the watched brands launched, what is still running, the weekly AI read. | Days running (no results) |

Where each of Cole's questions lives, once: video hook visual + spoken line = Hooks. Static visual type, format, length, creator = Ad type. In-image headline, CTA on statics, end card CTA = Copy. Angle and offer = Angles. Landing page = Landing pages. Competitor ads = Competitors.

---

## 11. What I would cut

1. **Products as its own tab.** It is one question inside Ad type ("which product is shown").
2. **Tests as its own tab.** Open tests sit on top of Learned; results become Learned lines.
3. **Any bar chart of offers.** Replaced by the timeline.
4. **Tone, length and sub-label chips on copy cards.** One chip per card, everywhere.
5. **Scores and grades** (Motion's hook score, Atria's A to D, any "predicted performance"). A made-up number hides the real one. Show hook rate.
6. **Win odds on anything that is not a test.** "Likely real" belongs to pairs and tests only.
7. **A report builder.** The page opens already cut. Four shelves beat an empty builder.
8. **A chat box on the research pages.** One written read per tab; questions go to Ask.
9. **Per-ad AI paragraphs on gallery cards.** One line, in the sheet.
10. **Buying Motion or Foreplay.** Locus has the brief, the Triple Whale visits and the loop; they do not. Atria: keep it only as the competitor feed, and decide after the Meta Ad Library path is checked.
11. **"Which ingredients work" on the old Creative page.** Lives once, as Ad type.

---

## 12. Build order

| # | Build | Why first | Size |
|---|---|---|---|
| 1 | Read our own videos with the existing video reader; store first 3 seconds (visual, text, spoken), beats, end card, transcript per unique video | Unlocks Hooks, end card, "where they leave", and fixes the wrong hook tag | One job + one table |
| 2 | Read the words inside images (headline, CTA) in the existing picture pass; add product and count | Unlocks the Copy tab's top half and Ad type's product row | Prompt change + re-tag (about $0.002 per creative **[V: round6:364]**) |
| 3 | Hooks tab (gallery + four shelves) | The "holy cow" screen; works on the smallest brand | Front end |
| 4 | "Brief this" + the Idea sheet + "came from" link on the card | Makes every other tab useful | Small; the writer exists |
| 5 | Learned tab, seeded from filed verdicts, written through the Strategist's memory | The memory | Small |
| 6 | Result back on the card at the wait window, judged against the floor | Closes the loop | Small |
| 7 | Competitors tab on the feed that proves workable | Needs the feed question answered | Medium |
| 8 | Ad type, Copy, Angles, Landing pages as designed in rounds 6 and 7, with the same-offer switch | Data mostly exists | Front end |
| 9 | 50 ad spot check of every AI field by a person, per brand, before a client sees any tag | Trust | Half a day of Ahsan's time |

---

## 13. Not verified

1. Cost of the video reader per video (half a cent is an estimate from a September note; the model has changed since).
2. That Gemini reads our own ad videos as well as it reads inspiration videos; that the mp4 fetch works for creator and partnership ads (some cannot be played at all **[V: account-health/CLAUDE.md "Some creatives can never be played"]**).
3. Whether Locus stores video length; whether Meta's second by second watch curve is available to our token.
4. How many unique videos each brand has, and how many clear 2,000 impressions.
5. The mix of CTA buttons in our accounts (my guess is nearly all Shop now).
6. Whether "same picture, different words" pairs can be found from stored data (round 7 item 8, still open).
7. Whether the Locus worker can read Meta's Ad Library on a schedule. Today's successful call was from this chat's Meta connector, not from the worker.
8. Meta's Ad Library API limits (EU and UK only for commercial ads): third party guides, not Meta's page.
9. Every vendor row in section 3 except the Motion help article and the Foreplay Spyder page (fetched today) and Atria's own connector description. MagicBrief's shutdown rests on one competitor blog.
10. TikTok Creative Center details and whether any feed exists.
11. Atria's tagging of our own ad accounts: the call was refused for lack of credits, so still unknown.
12. Monthly order tiers per brand in section 5 other than Dartee.
13. That cross-brand patterns hold (section 5, rule 4).
14. Sample floors: standard maths from round 6, never checked against three months of our own data.
15. AI tag accuracy: never checked by a person.
16. Whether the Strategist memory's 40 fact cap per brand fits a Learned log.
17. The mock canvases `CreativeAnalysis.dc.html` and `CreativeReview.dc.html` were only checked for their page titles today, not their tab rows.
18. Comments under our ads (objections, questions) would be a strong research source; I did not check whether the token can read them.
19. Google and TikTok results: nothing here covers them.

## Sources

Fetched or called today:
- https://help.motionapp.com/en/articles/8757799-see-which-creatives-need-a-new-hook
- https://www.foreplay.co/spyder-ad-spy
- Meta Ad Library through the workspace's Meta connector (search "golf belt", US, active)
- Atria connector tool descriptions (creative tagging, tracked advertiser stats); the account list call was refused: out of credits

Search summaries only (not opened):
- https://motionapp.com/faq , https://motionapp.com/releases
- https://www.tryatria.com/blog/creative-reporting-tools , https://www.tryatria.com/customers/vaynercommerce-atria-case-study
- https://www.foreplay.co/post/spyder-2-0 , https://www.gethookd.ai/blog/foreplay-vs-atria-vs-magicbrief-vs-gethookd
- https://magicbrief.com/features
- https://ads.tiktok.com/help/article/creative-insights , https://ads.tiktok.com/help/article/keyword-insights
- https://ppc.land/meta-unveils-creative-breakdown-for-flexible-formats-and-ai-generated-image-ads/ , https://www.jonloomer.com/meta-creative-testing/ , https://fitsmallbusiness.com/sales-marketing/meta-ads-creative-performance-by-asset/
- https://developers.facebook.com/docs/graph-api/reference/ads_archive/ , https://transparency.meta.com/researchtools/ad-library-tools

Repo and notes read today: `account-health/worker/src/ideas.js`, `creative.js`, `atria.js`, `stratmem.js`, `worker.js` (lines cited), `profit/worker/src/inspo.js`, `brand.js`, `account-health/CLAUDE.md`, rounds 6 and 7 of this audit, memory notes idea-to-brief, creative-engine, locus-angles-hub, strategist-brain.
