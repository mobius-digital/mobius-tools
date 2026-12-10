# Round 7: copy, and how to show it

Written 2026-11-24. Read only. Nothing in Locus, Meta or the repo code was changed.
Marks: **[V: source]** = I saw it myself today. **[NV]** = not verified, a guess or a second-hand claim.

Cole's questions this answers: Does Max look at subject lines, preview text or other copy? What visuals does he use? Anything on his X or blog? How are we separating copy? What do "enough" and "thin" mean? Clicks or conversions? How do we even test copy? Is the layout good? What do we call "On screen"?

---

## 1. Short answers

1. **Max has a page called "Subject Lines". Nobody outside has seen inside it.** It sits in his menu under Email & SMS in three separate screenshots. No post, article or listing shows its contents. **[V: 3 saved screenshots; welltv-x.md:11, 69]**
2. **Preview text: no sign of it anywhere.** Not in the menu, not on the site, not in the case study. **[V: searched, not found]** That is "not found", not "he does not do it".
3. **What he does show for a send is numbers, not words.** His "Campaign deep dive" table has, per campaign: recipients, revenue, first-time $, returning $, audience mix bar, open, click, conversion rate, revenue per recipient. The campaign names are blacked out, so we cannot tell if the subject line is in the row. **[V: saved screenshot]**
4. **The word "thin" is his.** His Unsubscribes page footnote reads: `Greyed / "thin" buckets have under 300 subscribers, too few to read as a trend.` The Locus mock borrowed it. He needs a footnote to explain it, which proves Cole's point: it is not a plain word. **[V: saved screenshot]**
5. **Clicks or conversions for copy? Clicks are the copy's own job. Sales are the whole ad's result.** Show both, side by side, and say which is which. Section 4.
6. **You can only test copy fairly one way: same picture or video, same ad set, different words.** Everything else on the page is a pattern, not a test, and the page must say so. Section 5.
7. **"On screen" becomes "Ad type".** Tabs go in the order a shopper meets the ad. Section 7.

---

## 2. What Max shows for copy

### Seen with my own eyes (19 saved screenshots from his X posts and the Shopify listing, all opened)

| Thing | What is on it | Mark |
|---|---|---|
| Menu item "Subject Lines" (icon is a letter T), under Email & SMS, between Campaigns and Flows, later between Holdout Tests and Send Time | Name only | **[V]** name, **[NV]** contents |
| Menu items "Experiments", "Property Compare", "Holdout Tests" | Names only. A/B results would live in Experiments (guess) | **[V]** names, **[NV]** contents |
| Menu item "Creative Archive" under Agency | Name only. Guess: every email they designed | **[V]** name, **[NV]** contents |
| Campaign deep dive | Stacked bars on top (first-time against returning revenue per send). Table per campaign: recipients, revenue, first-time $, returning $, audience mix, open, click, CVR, revenue per recipient. Open and click cells are shaded green by strength. Tiny bars sit under each number | **[V]** |
| Ask Well/AI answer | "Campaign performance by send hour": revenue per 1,000 recipients, total revenue, campaigns sent, avg open rate, avg click rate. Open and click columns are heat shaded | **[V]** |
| Unsubscribes | Footnote that defines "thin" as under 300 people | **[V]** |
| Email wireframes image | Four emails side by side as grey-box wireframes, each with a plain title above ("The Post-Purchase Welcome Email", "The 'How To Use It' Email", "The Optimized Billing Reminder", "The Optimized Order Confirmation"). One is a plain-text founder letter with the subject line shown: "Thank you so much for your order" | **[V]** |

So the honest read: **his tool measures sends by money and by who bought (new against returning). The words themselves are shown in a page we have not seen.** His public content is about timing, cohorts and churn, not about wording.

### His site, blog and listing (fetched today)

- **wellcopy.com is not his site.** It redirects to a domain-for-sale page. His site is wellcopy.net. **[V: fetch today]**
- wellcopy.net says: "Ongoing experimentation across subject lines, creative, timing, and offers" and "We run at minimum two meaningful A/B tests per week focused on lifecycle performance, not surface-level tweaks." **[V: fetch today, read through a summariser, so treat the exact wording as close but not checked letter by letter]** So he does test subject lines. He does not show how he reads the results.
- wellcopy.net has no blog. Its case studies (/case-studies/gains, /drink-willies, /livfresh) are results pages. The Gains one reports open rate going from about 25-30% to 60%+, send cadence from 1 to 3-5 a week, 11 flows rebuilt. No subject line, preview text or copy test is described. No charts. **[V: Gains fetched today; the other two not opened]**
- The Shopify listing (apps.shopify.com/welltv): four screenshots, all retention. Nothing about campaigns, subject lines or copy. Free, 0 reviews, launched June 18, 2026. **[V: fetch today]**
- His newsletter (inboxnewsletter.com): two web searches for a subject line or preview text post found nothing. Round 2 read the newest 84 posts for "welltv" only, not for subject lines, and archive pages 8 to 34 were never read. **[NV: not found is not the same as not there]**
- His X: round 2 read the 12 posts that mention WelLTV. None is about subject lines. I did not search his X today for "subject line" without the WelLTV filter. **[NV]**

### The visuals he uses (all seen)

1. Four number tiles with a small trend line and a source tag (Shopify, Recharge).
2. One big chart per question, with a title and a one-line "how to read this".
3. **A sentence under the chart that reads it in words**, with the key numbers in bold.
4. Histogram with a dashed running-total line and a 50% marker (time between orders, days until churn).
5. Stacked bars for "first-time against returning".
6. A single flat bar split into coloured parts with a small table under it (who unsubscribes).
7. A flow diagram for product journeys (1st to 4th order).
8. Tables where the cell itself carries the visual: heat shading, or a thin bar under the number.
9. Grey bars for small groups, with the reason in a footnote.
10. For posts and client Slack: the same chart with big red arrows and labels drawn on it.

Nothing he shows is a "words" visual. For that we have to look elsewhere.

---

## 3. How the others show copy

| Tool | How it shows copy | Mark |
|---|---|---|
| **Motion** | "Group by" Copy or Headline (also Ad name, Creative, Landing page). Default is a bar chart of spend and ROAS with the cut-off text on the axis. A switch flips it to **cards, one per text, words on top, numbers under**. Table below has the text, its tags, the numbers and "84 ads" as a link that opens the ads using that text. Extra metric: **"See more rate"** (did people tap to read the rest) | **[V: Motion's own tutorial, recorded Jan 2024, fetched today. motionapp.com now forwards to runneth.com]** |
| **Atria** | An AI reads each ad and gives it 10 labels: Persona, Core desire, USP, Theme, Key message, Emotion, Visual hook, Offer type, Media format, Production quality. Overview shows one bar chart per label type, with a switch for Spend, ROAS or CPA. Any AI label can be edited or removed. No minimum sample is stated anywhere | **[V: Atria help article, fetched today]** |
| **Klaviyo** | A/B test results tab on the campaign report. Top block: winner, status, **win probability**, lift, winning metric. Table of variations under it with open rate, click rate, orders. Labels: "Statistically significant" (win probability over 90% and over 50 deliveries each), "Promising" (repeat the test), "Not statistically significant", and no label when inconclusive. Winning metric can be open rate, click rate or placed order rate. Klaviyo itself warns that Apple's privacy opens make open rate shaky and says to consider click rate | **[V: Klaviyo help, fetched today]** |
| **Meta Ads Manager** | Breakdown > By dynamic creative element > Text, Headline or Description. One row per text with spend and results. Works whenever an ad has more than one text option. It does **not** report combinations (which text with which headline) | **[V: search summary of Jon Loomer's guide; the page itself blocked my fetch]** |
| **Triple Whale** | Creative Cockpit can group by Ad, Image, Video or Copy. Our own round 6 pull used its copy rows (`creatives_table`), so the data is real. Its AI tag columns are empty for Dartee | **[V: round6/creative-analysis.md:52 for the data; the grouping claim is from a search snippet, the help page blocked my fetch]** |
| **Foreplay Lens** | Creative reporting. I found nothing that says it labels or groups copy | **[NV]** |

### The best patterns for comparing pieces of text

1. **Show the words, not a name for the words.** Motion's card view and the current Locus mock both do this. A table of truncated text is unreadable.
2. **Group first, then open the group.** One bar per theme, click a bar, see the actual texts in it. A list of 40 texts with 3 orders each tells nobody anything.
3. **"Used in N ads" as a link.** A text is not one ad. Motion does this; the mock does this with thumbnails.
4. **Pairs.** The single most useful copy visual is two texts on the same picture, side by side, with the difference marked. Nobody above does this well. It is where Locus can be better than all of them.
5. **A verdict in words, with the odds.** Klaviyo's "Promising, repeat the test" beats a p-value and beats a coloured chip.
6. **A sentence under the chart that reads it.** Max's habit. Already in the mock as the Locus AI line.

---

## 4. Which number belongs to which part of an ad

An ad is a chain. Each part has one job, and one number that measures that job. Judging a part by the next part's number is how teams end up "testing copy" and learning nothing.

| Part of the ad | Its job | The number that belongs to it | Why |
|---|---|---|---|
| Thumbnail or first frame | Stop the thumb | **Hook rate** (3-second views / impressions) for video. For stills there is no hook rate; use outbound click rate | It is the only thing seen before anything is read |
| Rest of the video | Keep them watching | **Hold rate** (watched to 15 seconds or to the end / 3-second views) | Says if the body delivers what the hook promised |
| Primary text and headline | Earn the click | **Outbound click rate** (clicks that leave Meta / impressions) and **cost per outbound click**. Motion's "see more rate" is a bonus for long texts | The words sit between the stop and the click. Use outbound clicks, never "all clicks", which counts likes and profile taps |
| Landing page | Turn a visit into a cart, then an order | **Add to cart rate** and **visit to order rate** | The ad is finished once they land |
| The whole ad | Make money | **Cost per purchase** and **ROAS** (Triple Whale) against the brand's goal | Only the whole chain makes a sale |

**So, Cole's question: converts or clicks?**

- **Click rate is the copy's own number.** It is also the only one a small account can measure in a week.
- **ROAS is the ad's number, and the copy only owns a share of it.** But it is the one that pays, and copy can win the click and lose the sale. Round 6 found exactly that on Dartee: 418-16 and E38 send to the same page with the same offer, 418-16 turns 0.87% of visits into orders and E38 turns 2.08% **[V: round6/creative-analysis.md:126]**. A text that promises too much gets cheap clicks from people who will not buy.
- **Recommendation: show both on every row, labelled by job.** "Earned the click: 1.79%" and "The ad's result: 1.76x ROAS". Flag the two mismatches in plain words: "Gets clicks, does not sell" and "Few clicks, but the ones who click buy".
- **Cole is right that copy matters less than the creative.** The picture or first frame decides if anyone reads at all. The page should say that once, in its subtitle, and not pretend otherwise.

**One thing the current mock gets wrong.** Its headline finding is "Offer copy 2.01x". But 171 of those 177 ads are the BOGO ads, where the picture also says BOGO **[V: round6/creative-analysis.md table C1 row 1]**. That bar measures the offer, not the wording. The page must not present it as a copy win.

**Email is the same chain with different names.** Subject line and preview text: their own number is open rate, but Apple's privacy opens inflate it, so judge on click rate and placed order rate (Klaviyo says the same) **[V: Klaviyo help]**. Email body: click rate. Whole send: revenue per recipient, which is what Max leads with **[V: screenshot]**.

---

## 5. How to test copy on Meta without fooling ourselves

### Three levels, weakest to strongest

| Level | How | What it is good for | The catch |
|---|---|---|---|
| 1. **What already happened** (the page today) | Group every text by theme and add up its ads | Finding ideas to test | Not a test. Different texts ran on different pictures, at different times, with different budgets. The picture usually explains the gap |
| 2. **Meta's text options** | One ad, up to 5 primary texts and 5 headlines. Read it with Breakdown > Dynamic creative element > Text | A cheap first read. Same picture, same audience, same days | Meta does not split evenly. It quickly sends most delivery to the text it likes, so the losers get tiny samples. It also does not report which text ran with which headline **[V for the breakdown and no combinations; NV for "up to 5", from memory]** |
| 3. **A real split** | Meta's A/B test tool: copy the ad, change only the words, Meta splits the audience evenly and keeps the two halves apart. Run at least 7 days | A result you can act on | Costs real budget. Only worth it for the main evergreen text or a sale's headline |

**Rules for a fair copy test**

1. Same picture or video. Same ad set. Same landing page. Same days.
2. Change one thing: the primary text **or** the headline, not both.
3. Two versions, three at most.
4. Decide before it starts what number wins (click rate for most tests) and how long it runs.
5. Do not peek and stop early when one is ahead.

**Locus can find level 1.5 for free.** The team already runs the same picture with different words (Dartee has texts on 4, 13 and 171 ads). Locus can find every case where **one creative ran with two or more texts in the same ad set over the same days** and show just those as pairs. That is the nearest thing to a test without spending a dollar, and it is the part of this page nobody else has. **[NV: needs a check that the creative hash is stored per ad; round 6 says Locus reads the words from Meta for ad cards]**

### How much data a copy test needs

My own arithmetic (standard rule of thumb, 80% chance of catching a real difference), so **[NV as a quoted source, V as maths]**:

| What you are comparing | Each version needs about |
|---|---|
| Click rate, to catch one text being **about 60% better** (1.2% against 2.0%) | 4,000 to 5,000 impressions |
| Click rate, to catch **25% better** (1.2% against 1.5%) | 25,000 impressions |
| Orders, to catch one text converting **50% better** | About 100 orders each |

What that means in plain words:
- **Click rate tests are affordable.** Almost every Dartee text clears 5,000 impressions in a week **[V: round6/creative-analysis.md, Minimum sample]**.
- **Sales tests on copy are not affordable for most of our brands.** Dartee makes about 240 Meta orders a month across everything **[V: round6/creative-analysis.md:21]**. A two-way copy test read on orders would need most of a month's orders on two ads. So: test copy on click rate, then check the winner did not hurt cost per purchase.
- Vendor blogs quote "50 to 100 conversions per version" and "5,000 impressions per version". They disagree with each other and I found no official Meta number. **[NV]**

---

## 6. The Copy page for Locus: what to build

Current mock: `scratchpad/prev/CopyAnalysis.png` **[V: opened]**. It is a decent start: real words on cards, one chart, a goal line, "Used in N ads". What needs to change is below.

### What it covers and says so

Subtitle, one line: **"Which words earn the click, and do those clicks buy? Meta sales ads only. The picture matters more than the words, so only the 'Same picture, different words' rows are a fair test."**

### What it leads with (top to bottom, each its own full-width row)

1. **One sentence from Locus AI** that reads the page, with numbers. Keep.
2. **Same picture, different words.** New, and it goes first because it is the only part that is close to a test. Each row is one creative (real thumbnail, large) with its two or three texts beside it, the differing words highlighted, click rate and ROAS under each, and a plain verdict: "B earned 40% more clicks. Based on 9,200 views each. Likely real." or "Too close to call." When there are none: "No picture has run with two different texts yet. Start a test" (button opens Tests).
3. **Themes chart.** One bar per theme. Keep it, with two changes: each row shows **two** marks (click rate = the words' job, ROAS = the ad's result) and a caption that says "A pattern across different pictures, not a test."
4. **The texts in the chosen theme**, as cards with the full words (expandable), the real thumbnails of the ads using it, the two numbers, and "Use again". Keep.

Primary text / Headlines switch stays. That is the right separation: they are two fields in Meta and two rows in Meta's own breakdown.

### How themes are assigned (answering "how are you separating the copy?")

Today in the mock the themes were labelled by hand **[V: mock footnote]**. In the build:

1. Clean the text first. The same text currently counts as 3 texts because of a line break or a capital letter **[V: round6/creative-analysis.md:62]**.
2. An AI pass reads the words only (no picture) and picks **one theme from a fixed list**: the brand's own angles, plus Offer and Giveaway. It never invents a label, so groups stay stable **[V: this is the round 6 plan, creative-analysis.md section 6]**.
3. The team can change any label, and add a theme, in one click on the card. Atria works the same way **[V]**. So the answer to "what if there are other categories?" is: the list is the brand's, and it is editable.
4. At most 5 themes shown. The rest roll into "Other". More groups than that and every group is too small to read.
5. Say once, quietly, under the chart: "Themes picked by Locus AI from this brand's angles. Change one on its card." Not a chip on every row.

### Sample size in plain words (replacing "enough" and "thin")

Put the count in the sentence and let the bar's colour do the rest. No chips.

| Now | Replace with |
|---|---|
| "enough" | **"Based on 128 orders."** Solid coloured bar |
| "thin" | **"Only 7 orders. Too early to say."** Grey bar, number still shown |
| "Thin: under 30 orders" legend | **"Grey = fewer than 30 orders. Read it as a hint, not a result."** One line under the chart |
| "thin, 17 orders" chip on a card | **"17 orders so far"** in small grey text beside the ROAS |
| pair verdicts | **"Likely real"**, **"Could be luck"**, **"Too close to call"**, each followed by "based on N views each" |

The floors stay as round 6 set them: 30 orders before a theme's ROAS is trusted, 10 before a single text shows a ROAS at all, 5,000 impressions before a click rate **[V: round6/creative-analysis.md, Minimum sample]**. Default window on this page should be 60 or 90 days, not 30, so more rows clear the floor.

### Is the current layout good?

Mostly yes. Fixes, in order:
1. **Too many chips.** Each card has four (theme, sub-label, length, sample). Keep the theme only. Length and sub-label go; the words are right there to read.
2. **No click rate bar.** CTR is small text. It is the copy's own number, so it gets equal weight with ROAS.
3. **Thumbnails are grey boxes.** They need to be the real ads, big enough to recognise, and clickable to the ad.
4. **Texts are cut at one line.** Add "show all".
5. **The chart's lead number claims too much** ("Offer, 2.01x"). See section 4.
6. **Nothing is a test.** Add the pairs row.

### Subject lines (for Email & SMS, same pattern)

Not a new page. A block on Email & SMS > Campaigns, as round 3 decided **[V: round3/email-like-max.md:67]**: each sent campaign as a card with the **subject line and preview text written out**, the email thumbnail, click rate and revenue per recipient, and for A/B sends the two subject lines side by side with Klaviyo's own verdict. Lead with click rate and orders, show open rate small. Whether Locus can read A/B variation results from Klaviyo today: no, it never asks for them **[V: round3/email-like-max.md:64]**. Whether it stores preview text: not checked **[NV]**.

---

## 7. A better name for "On screen", and for the tab set

**What that tab holds:** video or still, people or no people, creator or brand made **[V: mock]**. Those are facts about what kind of ad it is.

**Are they preset or tagged?** Tagged. An AI pass looks at each ad's picture or frames and fills a fixed set of fields. It was built in October and no screen was ever put on top of it **[V: round6/creative-analysis.md:40]**. New categories mean adding a field to that pass (round 6 proposes two: products shown, and how many) **[V: creative-analysis.md:147-152]**.

**"Products shown, read from headlines that name the belt"** means the ad's **headline field in Meta** (the bold line under the picture), not text inside the image. It is a stand-in until the AI pass reads the product from the picture itself **[V: creative-analysis.md:154-157]**. The mock should say "from the ad's headline" or, better, wait for the picture read.

**Names**

| Now | Proposed | Why |
|---|---|---|
| On screen | **Ad type** | It answers "what kind of ad is this": video or still, person or product, creator or brand. Second choice: "Format and people" |
| Copy | **Copy** (keep) | The team's own word |
| Tab order: Landing pages, Copy, On screen, Products, Hooks, Tests | **Hooks, Ad type, Copy, Products, Landing pages, Tests** | The order a shopper meets the ad: first second, what it is, what it says, what it sells, where it lands. Tests last because it is where you act on the rest |
| Page: What works | **What works** (keep), subtitle "Every part of the ad, and the number that belongs to it" | Round 6 named it; the team asked for exactly this |

On each tab, one small grey line under the title naming its number: Hooks "judged on hook rate", Ad type "judged on ROAS", Copy "judged on click rate, checked against ROAS", Landing pages "judged on add to cart and visit to order". That one line answers "which metric matters" on every tab without a legend.

**A better way to show Ad type:** instead of three small comparison bars, one full-width row per question with the real ads under each side: "Video or still?" then two big tiles, each with its ROAS against goal, how many ads, how many orders, and its three biggest ads as thumbnails. The ads are the proof; the bar alone is not.

---

## 8. Not verified

1. What is inside WelLTV's Subject Lines, Experiments, Holdout Tests, Property Compare and Creative Archive. Names only.
2. Whether Max looks at preview text at all. Not found anywhere public.
3. Whether his newsletter or X has a subject line post. Two searches found none; his X was not searched without the WelLTV filter, and newsletter archive pages 8 to 34 were never read.
4. wellcopy.net quotes came through a page summariser. Two of its three case studies were not opened.
5. Jon Loomer's page on Meta text breakdowns and Triple Whale's Creative Cockpit help page both blocked my fetch (403). Those rows rest on search summaries.
6. "Up to 5 primary texts and 5 headlines per ad" and "Meta shifts delivery to its favourite text" are from memory, not a page read today.
7. Sample size numbers in section 5 are my arithmetic. No official Meta minimum was found; vendor blogs disagree.
8. Whether Locus stores a creative id per ad that would let it find "same picture, different words" pairs. Needs a code check.
9. Whether Locus stores Klaviyo preview text.
10. The 14 newer screenshots in the tool-results folder (Nov 24) were not opened. By time and size they are from today's mock work, not WelLTV.
11. Motion's site now forwards to runneth.com. I did not check whether that is a rename.

## Sources fetched today

- https://apps.shopify.com/welltv
- https://www.wellcopy.net and https://www.wellcopy.net/case-studies/gains
- https://www.wellcopy.com (redirects to a domain sale page)
- https://runneth.com/library/talk/pull-copy-insights-find-what-works/ (Motion's copy tutorial)
- https://intercom.help/atria-e5456f8f6b7b/en/articles/13885360-find-winning-ad-formulas-with-raya-s-ai-creative-tagging
- https://help.klaviyo.com/hc/en-us/articles/360052794352 and search summary of https://help.klaviyo.com/hc/en-us/articles/360052793012
- Search summary only: https://www.jonloomer.com/qvt/breakdowns-for-text-variations/ , https://kb.triplewhale.com/en/articles/6362638-analyze-creative-performance-with-creative-cockpit , https://foreplay.co/lens-creative-analytics
