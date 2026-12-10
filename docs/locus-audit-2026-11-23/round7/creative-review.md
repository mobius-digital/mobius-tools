# Round 7: Creative review (the page Cole has not seen a mock of)

Written 2026-11-24. Brand for every real pull: Dartee Golf (`brand_dartee_golf`, Triple Whale store `dartee-dev.myshopify.com`). Window: Oct 25 to Nov 23, 2026 (30 days). Everything was read only.

Marks: **[V]** = verified today, source named. **[NV]** = not verified.

Platforms covered: **Meta only**. Nothing here was checked for Google or TikTok.

---

## 1. Short answers

| Cole asked | Answer |
|---|---|
| Is there a page to review the creatives in the account right now? | **Half of one, and it is hidden.** Locus today has a Creative page with ad cards, a Scale / Keep / Watch / Trim / Cut call, an "Opener" or "Closer" tag and "Which ingredients work". It has no account mix up top, no first click vs last click vs Meta shown side by side, no add to cart rate, and no written read. **[V: `profit/v2.js`]** |
| Split of videos and statics | Not shown as a lead today. Real numbers below: stills are 61% of sales spend, video 34%. **[V]** |
| What stage of the funnel each works at | Built as a small tag (Opener / Closer) from Triple Whale first click vs last click revenue, 1.3x rule. **[V: v2.js line 1731]** Nobody sees it as a map. |
| First click vs last click vs Meta's own count | Locus stores all three per ad. Meta's own count is kept as `meta_purchases` and drawn nowhere, on purpose (rule 2026-10-04). **[V: account-health/CLAUDE.md]** The new page shows it as a third, greyed bar: a second opinion, never the verdict. |
| CTR, add to cart rate | CTR is on today's cards. Add to cart per ad is synced (`ad_daily.add_to_cart`) and Triple Whale has pixel add to carts per ad. Neither is on a card. **[V]** |
| The AI interpreting it | Not on the Creative page today. The "funnel grade" (this ad vs the account's median ad, step by step, with the weakest step named) is rule based and sits inside the ad sheet. **[V: v2.js lines 614 to 639]** |

**The one finding that should shape the page [V]:** in these 30 days Triple Whale credited 193 first click orders to Meta ads. **91 of them (47%) were started by 55 ads that spent $0 in the window.** They are old videos that are switched off: 291 B UGC (11 orders), 268 A UGC (7), 350-1 (6), 2804-2 (5), 217 C UGC (5). On last click only 8 of 166 orders came from ads that are off. So the ads running now are almost all closers (sale stills), and the journeys they close were opened weeks ago by UGC videos nobody is replacing. A page that only lists live ads would never show this.

---

## 2. What Locus has today

| Thing | Where | State |
|---|---|---|
| Creative page: one card per ad or per creative, sort, tag filter, compare 2 to 4 | `profit/v2.js` `adModel` + creative() | Built **[V]** |
| The call on each card, ad set first (anchor = Keep, small ad over the line = Trim, set misses = Cut for all) | v2.js 1722 to 1747, memory `adset-first-rule` | Built **[V]** |
| Funnel role tag | v2.js 1731: `fc_rev >= lc_rev x 1.3` = Opener, `lc_rev >= fc_rev x 1.3` = Closer, nothing shown when the two together are under one goal CPA. `fc_rev` = Triple Whale `fullFirstClick`, `lc_rev` = `lastPlatformClick`, from `hub.js creativeBrand` | Built, shown as a chip only **[V]** |
| "Which ingredients work" | v2.js 1919 to 1954: one ingredient at a time (Format, Hook, Who is on screen, The product, Offer, Words on the ad), share of spend bar, CPA and ROAS vs the account, best and worst marked | Built **[V]** |
| Funnel grade per ad (hook, hold, CPM, CTR, conversion rate vs the account median; names the weakest step and the fix) | v2.js 614 to 639 | Built, inside the ad sheet **[V]** |
| One ad over time (7 / 14 / 30 days vs the period before, week by week) | v2.js 640 on | Built **[V]** |
| Where every ad sits (spend vs cost per purchase), Hook against hold, When ads tire, Launch cadence, Look alikes, 90 day customer value per ad, By angle | same page | Built **[V]** |
| AI tags per creative | `account-health/worker/src/creative.js`, table `ad_tag` | Built, hourly **[V]** |
| Meta's own purchases per ad | `meta_purchases` / `meta_revenue` in the API answer | Stored, drawn nowhere **[V]** |
| Add to cart per ad | `ad_daily.add_to_cart` (Meta), Triple Whale `add_to_carts` (pixel) | Stored, not on a card **[V]** |
| A written read of the account's creative | none on this page | Missing **[V]** |

So the engine is there. What is missing is the top of the page (mix, role map, the read) and the three counts side by side.

### The tag questions, plainly

- **Video / still / carousel is not AI.** It is Meta's own `media_type` for the creative. Fixed by Meta. **[V: v2.js 1647 to 1653]**
- **People, hook, product role, words on the image, offer, AI format, message are AI tagged.** Claude Haiku looks at the cover image and reads the headline, primary text and ad name, once per creative, about a fifth of a cent. It must pick from a fixed list and is told never to invent a value. **[V: creative.js lines 80 to 89]**
- **The fixed list today [V]:**
  - person: none / hands only / face / several people
  - product: hero / in use / in background / not shown
  - hook: question / bold claim / problem or pain / result or proof / offer or price / curiosity / social proof / how-to / news or launch / other
  - words on the image: none / light / heavy
  - offer: none / discount / free shipping / bundle or gift / limited time
  - AI format: UGC talking head / UGC demo / founder or team / product demo / studio product shot / lifestyle photo / graphic or text-led / testimonial or review / before and after / comparison / meme or skit / unboxing / carousel of products / other
  - message and notes: free text (2 to 5 words, and one sentence)
- **Creator or brand made is not a tag at all.** In round 6 and here it is worked out from the ad name (`trybe=` in the name) or the campaign name ("Creator"). **[V]** It should be written once at launch, because Locus knows which production cards are creator videos.
- **How a new category gets added today:** a developer edits the list in the prompt in `creative.js` and the matching row list in `v2.js` (`TAG_DIMS`). Creatives already tagged are not re-read (the hourly job only tags creatives with no tags), so a new category needs a one time re-tag, roughly $0.002 per creative. There is no screen to add a category and no way to fix a wrong tag by hand. **[V: creative.js `tagTick`, no edit route]** Proposal: one small settings list per brand ("Tags we track") plus a "Fix this tag" link on the ad sheet.
- **"Products shown, read from headlines that name the belt"** meant the ad's **headline field** (the bold line under the picture that we type in Ads Manager, e.g. "Bubble Gum Gator. BOGO 50% off."), pulled from Triple Whale's copy table. It was not text inside the image and it was not the image. **[V: round6 table B1]**
- **Is the picture itself analysed?** Yes, but thinly. The AI sees one image: a still, or for a video only the cover frame. It answers whether a person is there and whether the product is the hero. It does not say WHICH product, how many, or what happens in the video after the first frame. No transcript. **[V: creative.js prompt]** Tag accuracy has never been spot checked by a person. **[NV]**
- **"On screen" as a label:** rename the tab to **"What is in the ad"** (what the viewer sees: people, product, words, offer).

---

## 3. REAL tables, Dartee, Oct 25 to Nov 23

Source for all of section 3: Triple Whale warehouse (`pixel_joined_tvf` for spend, clicks, visits, add to carts, orders; `ads_table` for 3 second views), channel `facebook-ads`. **[V]**

How to read the three counts:
- **Last click** = Triple Whale model "Last Click", lifetime window.
- **First click** = Triple Whale model "First Click", lifetime window.
- **Meta's count** = what Meta itself reports for the ad (includes view-through sales). Second opinion only.
- Warning: Locus screens use Triple Whale **last platform click**, which runs higher than the warehouse "Last Click" (ad 418-16: $4,532 in Locus vs $3,190 here **[V: `/api/hub/creative` vs warehouse]**). The page must pick one and print it under the chart. The roles below use the two warehouse models so both sides come from one source.
- Click rate = outbound clicks / impressions. Hook rate = 3 second views / impressions. Add to cart rate = pixel add to carts / visits from the ad.
- Sales campaigns only. The giveaway and VIP sign up campaigns ($6,513, 27 ads) buy leads and are left out.

### REAL TABLE 1. Account mix (ads that spent, sales campaigns: 470 ads, $18,677)

By format (Meta's own format field):

| Format | Ads | Spend | Share of spend | Click rate | Add to cart rate | Last click: orders, ROAS | First click: orders, ROAS | Meta's count: orders, ROAS |
|---|---|---|---|---|---|---|---|---|
| Still | 285 | $11,362 | 61% | 1.28% | 12.8% | 109, 1.41 | 72, 0.95 | 168, 2.12 |
| Video | 158 | $6,348 | 34% | 1.12% | 6.3% | 43, 0.90 | 23, 0.44 | 68, 1.25 |
| Format not given by Meta (mostly UGC video by name) | 19 | $928 | 5% | 1.26% | 4.9% | 6, 0.93 | 7, 1.03 | 10, 1.72 |
| Carousel | 8 | $39 | 0% | not enough | not enough | 0 | 0 | 0 |
| **All sales ads** | **470** | **$18,677** | | **1.23%** | **10.7%** | **158, 1.21** | **102, 0.78** | **246, 1.80** |

By who made it (from the ad name or campaign name, not a tag):

| Made by | Ads | Spend | Share of spend | Last click: orders, ROAS | First click: orders, ROAS | Meta's count: orders, ROAS |
|---|---|---|---|---|---|---|
| Brand made | 333 | $14,305 | 77% | 123, 1.27 | 83, 0.85 | 204, 2.00 |
| Creator | 137 | $4,372 | 23% | 35, 1.02 | 19, 0.53 | 42, 1.15 |

Inside video: creator video 135 ads, $4,354, last click 35 orders (1.03). Brand video 23 ads, $1,994, last click 8 orders (0.63), Meta's count 26 (1.45).

What it says, honestly:
- Meta counts 56% more orders than Triple Whale last click (246 vs 158). The gap is biggest on brand video (26 vs 8), which fits view-through credit. **[V numbers, NV cause]**
- Stills beat video on every count, but this is the Early Black Friday BOGO stills against everything else (round 6 warning still stands). It is an offer result, not a format result.
- The live account is weak at opening. First click ROAS is 0.78 for ads that spent. See the next table for where the openers really are.

### REAL TABLE 2. Who started the journeys vs who closed them

| | Ads | First click orders | First click revenue | Last click orders | Last click revenue |
|---|---|---|---|---|---|
| Ads that spent in the window | 497 | 102 | $14,542 | 158 | $22,564 |
| Ads that spent $0 in the window (switched off) | 55 first click, 23 last click | **91** | **$13,158** | 8 | $1,087 |

Top "off" openers **[V]**: 291 B UGC (video, 11 orders, $1,350), 268 A UGC (video, 7, $963), 350-1 (still, 6, $976), 2804-2 (creator video, 5, $654), 217 C UGC (video, 5, $694), 238 A UGC (video, 4, $475).

Read: almost half of the customers who bought in the window first met Dartee through an ad that is no longer running, mostly UGC video from the old Creative Testing campaign. The sale stills collect them. When that pool of warmed people runs out, the stills will look worse and nobody will know why. This is the "role map" in one table.

### REAL TABLE 3. Top 30 sales ads by spend

Role rule (same as Locus today): first click revenue 1.3x last click or more = **Opener**; last click 1.3x first click or more = **Closer**; in between = **Both**. Tagged only with 5+ orders across the two counts; under that it says "not enough yet". "Last spent" is from Triple Whale, not from Meta's live status **[NV: `meta_live` answer was too large to read in this pass]**.

| # | Ad | Format | Ad set | Last spent | Spend | Impr. | Click rate | Hook rate | Add to cart rate | Last click orders, ROAS | First click orders, ROAS | Meta orders, ROAS | Role |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 418-16 Still | still | EBF New people | Nov 23 | $2,843 | 159,212 | 1.35% | | 13.6% | 21, 1.12 | 25, 1.39 | 35, 1.99 | **Both** (most first click orders of any live ad) |
| 2 | E38 Still | still | EBF New people | Nov 22 | $2,009 | 84,517 | 1.31% | | 16.7% | 26, 2.07 | 20, 1.52 | 32, 2.42 | **Closer** |
| 3 | 373-15 | still | 373 Still (CBO #2) | Nov 23 | $1,335 | 36,660 | 1.58% | | 4.9% | 14, 1.57 | 9, 0.96 | 16, 1.61 | **Closer** |
| 4 | E25 Still | still | EBF New people | Nov 23 | $530 | 25,315 | 1.24% | | 20.3% | 7, 1.96 | 4, 1.29 | 13, 3.53 | **Closer** |
| 5 | E36 Still | still | EBF New people | Nov 23 | $529 | 23,462 | 1.27% | | 21.5% | 7, 1.56 | 2, 0.56 | 14, 3.67 | **Closer** |
| 6 | 418-43 Video | video | EBF New people | Nov 20 | $513 | 12,519 | 3.26% | 36% | 12.4% | 5, 1.36 | 2, 0.57 | 8, 2.21 | **Closer** |
| 7 | 291-2 UGC Remake | video | 291 UGC Remakes | Nov 5 | $473 | 35,089 | 0.59% | 23% | 5.0% | 0 | 0 | 10, 1.86 | No Triple Whale sale. Meta counts 10 |
| 8 | Andy Wilkerson, Midnight Black Caiman | creator video | Trybe 11/10 | Nov 23 | $450 | 13,909 | 0.88% | 18% | 4.4% | 3, 1.01 | 0 | 3, 0.76 | not enough yet |
| 9 | Anthony Kaminski, Albino Gator | creator video | EBF New people | Nov 23 | $444 | 11,863 | 1.84% | 31% | 6.8% | 6, 2.28 | 6, 2.03 | 7, 2.36 | **Both** |
| 10 | 418-34 Still | still | EBF New people | Nov 17 | $433 | 22,008 | 1.23% | | 22.9% | 7, 1.97 | 1, 0.34 | 7, 1.95 | **Closer** |
| 11 | 291-3 UGC Remake | video | 291 UGC Remakes | Nov 23 | $356 | 25,149 | 0.65% | 20% | 5.0% | 2, 1.13 | 1, 0.29 | 3, 0.88 | not enough yet |
| 12 | Jett Slepak 09/04 (a4cac66a) | creator video | Trybe Jett Slepak | Nov 9 | $315 | 10,761 | 1.00% | 21% | 7.8% | 3, 0.85 | 2, 0.71 | 4, 1.81 | **Both** (thin: 5 orders) |
| 13 | 371-2 UGC Muni | video (no format from Meta) | 371-2 UGC Muni | Nov 11 | $307 | 10,063 | 1.04% | 22% | 7.3% | 2, 0.76 | 3, 1.09 | 5, 2.71 | **Opener** (thin: 5 orders) |
| 14 | Caleb Schroeder, Sahara Sunset | creator video | Trybe Partnerships 09/04 | Nov 17 | $306 | 6,171 | 1.17% | 18% | 9.2% | 2, 0.90 | 1, 0.28 | 2, 0.90 | not enough yet |
| 15 | E38 Still | still | EBF Past buyers | Nov 23 | $246 | 8,914 | 1.21% | | 13.3% | 2, 1.21 | 0 | 6, 3.62 | not enough yet (past buyers set, closer by design) |
| 16 | 375-1 | still | 375 Still | Nov 17 | $210 | 3,971 | 2.67% | | 3.7% | 1, 1.41 | 2, 0.58 | 1, 0.63 | not enough yet |
| 17 | Branson Huelsing, Bayou Brown Gator | creator video | Trybe Partnerships 09/04 | Nov 3 | $208 | 5,267 | 1.56% | 40% | 7.0% | 1, 0.49 | 3, 1.97 | 1, 0.71 | not enough yet (leans opener) |
| 18 | 378-4 | still | 378 Still | Nov 7 | $204 | 5,999 | 1.07% | | 5.5% | 1, 0.38 | 1, 0.38 | 0 | not enough yet |
| 19 | 409-2 Video | video | 409 Video | Nov 21 | $176 | 12,250 | 0.69% | 23% | no carts | 0 | 0 | 1, 0.82 | No Triple Whale sale |
| 20 | Jett Slepak 08/15 | creator video | Jett Slepak | Nov 17 | $162 | 3,979 | 1.76% | 23% | 3.0% | 1, 1.47 | 0 | 1, 0.02 | not enough yet |
| 21 | Anna Bell, Bayou Brown Gator | creator video | EBF New people | Nov 23 | $156 | 3,314 | 0.94% | 17% | 2.8% | 2, 1.35 | 0 | 1, 0.95 | not enough yet |
| 22 | 418-26 Still | still | EBF New people | Nov 21 | $154 | 5,378 | 1.04% | | 14.8% | 0 | 1, 0.75 | 1, 0 | not enough yet |
| 23 | 408-2 Still | still | 408 Still | Nov 22 | $148 | 8,604 | 0.81% | | 6.9% | 2, 1.71 | 2, 2.61 | 4, 3.43 | not enough yet (leans opener) |
| 24 | 418-04 Still | still | EBF New people | Nov 21 | $146 | 6,028 | 1.23% | | 14.6% | 0 | 1, 0.72 | 0 | not enough yet |
| 25 | Evan Olbricht, Desert Storm Tan (54cff9ba) | creator video | Trybe 11/10 | Nov 23 | $144 | 3,592 | 1.50% | 20% | 4.8% | 3, 1.79 | 1, 1.03 | 3, 2.53 | not enough yet |
| 26 | 371-1 UGC Muni | video (no format from Meta) | 371-1 UGC Muni | Nov 7 | $144 | 2,536 | 2.72% | 29% | 1.3% | 0 | 2, 2.35 | 0 | not enough yet (leans opener) |
| 27 | Jett Slepak 08/25 (c74e5674) | creator video | Trybe Jett Slepak | Nov 16 | $139 | 5,442 | 1.05% | 32% | 5.7% | 3, 2.60 | 1, 0.76 | 1, 0.75 | not enough yet |
| 28 | 3005-3 Hozzle and Hack | creator video | 3005 Hozzle and Hack | Oct 27 | $136 | 3,833 | 1.33% | 38% | 1.7% | 1, 0.86 | 1, 0.86 | 1, 0.85 | not enough yet |
| 29 | 418-42 Video | video | EBF New people | Nov 23 | $134 | 5,094 | 1.26% | 22% | 9.5% | 1, 1.10 | 0 | 2, 1.22 | not enough yet |
| 30 | 418-34 Still | still | EBF Past buyers | Nov 19 | $132 | 4,609 | 1.74% | | 13.8% | 1, 1.12 | 1, 1.12 | 3, 2.78 | not enough yet |

Role count among the 30: Closer 6, Both 3, Opener 1 (thin), no Triple Whale sale 2, not enough yet 18. **Only 12 of 30 ads have enough orders to carry a role.** That is the honest state of a brand with about 160 Meta orders a month, and the page has to say "not enough yet" in grey instead of guessing.

Things a buyer or strategist would act on from this table:
1. **418-16 is the anchor and the only live opener of size** (25 first click orders, the biggest spender in Early Black Friday | New people). Its last click ROAS is the weakest of the big stills (1.12). Ad set first rule says keep it, and brief a new opener beside it, never just switch it off.
2. **291-2 UGC Remake: $473, Meta says 10 sales, Triple Whale says 0 on both counts**, click rate 0.59%. People watch and do not click. This is the ad where the three counts disagree most. It has been off since Nov 5.
3. **418-43 Video has the best click rate (3.26%) and hook rate (36%) of anything with spend** and middling sales. Recut candidate: keep the opening.
4. **Sale stills put 13 to 23% of visitors into the cart; creator videos 3 to 9%.** Same offer for the creator videos in the EBF set (rows 9, 21), so part of that gap is the creative, not the offer.
5. Hook rate above 35% with weak sales (rows 6, 17, 28): the opening works, the rest does not.

---

## 4. The design: ONE page, "Creative review"

For the buyer and the creative strategist. One job: **look at every creative running now, see what each one is doing, and leave with what to make next.** Says under the title: "Meta ads. Triple Whale last platform click unless a bar says otherwise."

Top to bottom. Every chart is its own full width row with real height. No row of pills.

### Row 1. The read (Locus AI), 3 sentences at most
A plain text block at the very top, written by Locus from the numbers below it, never from thin groups. Example from today's data:
> "Stills take 61% of sales spend and close at 1.41. Almost half of this month's buyers first came in through videos that are now off (291 B, 268 A). You have one live opener, 418-16. Make openers next."

Under it one grey line: what it was written from and when ("30 days, 158 orders, written 7:02am"). A "Why?" link opens the evidence rows it used. It is the same model call as the Strategist with the page's numbers; no chat box on the page.

### Row 2. The account mix (full width, one chart)
Two thick horizontal bars, stacked by share of spend:
- **Video / Still / Carousel** (Meta's format)
- **Brand made / Creator**

Each segment is labelled with its share and one number: ROAS (a platform or ad number, so ROAS, not MER). Click a segment and the gallery below filters to it. A third bar, "What is in the ad", lets the strategist switch the cut to people, product role, offer or words on the image (the AI tags), one at a time. Segments under 10 orders are grey and say "not enough yet".

### Row 3. The role map (full width, one chart)
The chart that answers "what stage of the funnel does each one work at".
- One dot per creative. Left to right = share of its credit that is first click (0% = pure closer, 100% = pure opener). Up = spend. Dot size = orders. Three soft bands labelled **Closers / Both / Openers**.
- Ads with too few orders sit in a grey strip under the chart, counted, not plotted.
- **A second strip under it: "Opened journeys this month, now off"** with thumbnails of the off ads that still started sales (Table 2). This is the part no other tool shows.
- One sentence above the chart: "6 closers, 3 both, 1 opener. 47% of first click orders came from ads that are off."

### Row 4. The gallery (cards, thumbnail first)
One card per creative (same creative in four ad sets = one card, as today).

Card anatomy:
1. **Thumbnail, big** (4:5, plays in place for video). Format icon in the corner. 
2. Name, one line, and the ad set chip ("Set: on goal") because the set is judged first.
3. **Role tag** in words: Opener / Closer / Both / Not enough yet. One tag, not a row of chips.
4. **Four numbers, never more:** Spend, Cost per sale (against goal), Click rate, Add to cart rate. For a video the fourth slot shows Hook rate and add to cart moves into the sheet.
5. **The three count mini chart:** three short horizontal bars, same scale, stacked tight:
   - First click (Triple Whale)
   - Last click (Triple Whale)
   - Meta's own count (grey, hatched: second opinion)
   
   Bar length = orders, the number at the end of each bar, ROAS in small type on hover or tap. One glance says "Meta claims 10, Triple Whale 0" (291-2) or "opens more than it closes" (418-16). This replaces the 13 column table.
6. The call (Scale / Keep / Watch / Trim / Cut) stays where it is today, quiet, bottom right.

Sort: cost per sale against goal by default (Cole: cost per purchase first). Other sorts: spend, first click orders, hook rate, newest. Filters come from clicking Row 2 or Row 3, not from a filter bar.

### The ad sheet (click a card)
Everything else Cole uses lives here, so nothing is dropped: the player, the three counts with ROAS and revenue, the funnel grade against the account median with the weakest step named, hook and hold with the drop off curve, day by day and week by week, the ad set scorecard and its sibling ads, the AI tags with "Fix this tag", the 90 day customer value tag, the copy, the landing page it sends to with a "View page" button, and "Make the next version". One short AI line at the top of the sheet: "Gets the click, loses the sale: 1.35% click rate, 0.87% of visits buy. Fix the match between this ad and the page."

### Floors (so the page never lies)
- Role tag: 5+ orders across first and last click. Under that: "Not enough yet".
- Mix segment ROAS: 10 orders to show, 30 to call a winner.
- Hook rate: 2,000 impressions. Click rate: 5,000 impressions. Add to cart rate: 300 visits.

---

## 5. Where it lives, and what each of the three pages is for

| Page | One line | Who | Changes |
|---|---|---|---|
| **Ads > Meta > Top ads** | "Which ads do I raise, keep or cut today?" A ranked list with the call. | Buyer, daily | Stays. Loses By angle and Tests (round 6) and loses the tag chips. Each card links to its Creative review sheet. |
| **Creative > Creative review** (new) | "What is every creative in the account doing right now, and what role does it play?" | Buyer and strategist, weekly, and on the Monday call | New. Replaces today's hidden Creative page; its charts move into this page or into the ad sheet. |
| **Creative > What works** | "What have we learned that goes into the next brief?" Patterns across many ads over 60 to 90 days: angles, what is in the ad, copy, landing pages. | Strategist, weekly and monthly | Stays, four tabs. "On screen" is renamed "What is in the ad". |

Overlaps and the merge:
- **"Which ingredients work" lives once, in What works > What is in the ad.** Creative review only uses the same tags as a way to cut the mix bar. No second ingredient table.
- **Top ads and Creative review share one card and one sheet** (already true in code: `adModel` builds both). Top ads = that card sorted by the call. Creative review = that card with the role map and mix above it. If Cole wants one page fewer, the honest merge is: **Top ads becomes a sort inside Creative review ("By call")** and Meta > Top ads is a link to it. I would start with two entries and one shared card, and merge if the team only ever opens one.
- **Landing pages** stays in What works (ad vs page, for strategy). Website keeps pages for all traffic. The sheet's "View page" button is how a page is seen from an ad.
- Menu spot: Creative > **Creative review**, first item, above What works. Client sees it (no call buttons, no "Fix this tag").

---

## 6. Build notes

1. No new data source. Everything on the page is already in `/api/hub/creative` (fc_rev, lc_rev, meta_purchases, hook, tags, ad set) plus add to cart, which is synced but not returned on the card. First click and last click ORDERS need adding next to the revenue (today only revenue rides along).
2. One new read: first click credit for ads with no spend in the window (today the route drops ads that did not spend, which hides Table 2).
3. One model call per brand per morning for the read; cached; never written when under the floors.
4. Creator vs brand written as a real field at launch.
5. Tag upkeep: a per brand tag list, a re-tag button, a "Fix this tag" link, and a 50 ad spot check before a client sees tags.
6. Video tags from more than the cover frame (transcript plus 3 early frames) is a later wave; until then the page says "tagged from the cover frame" on video cards.

---

## 7. Not verified

- Live status of each ad right now: `meta_live` for Dartee came back too large to read in this pass, so "Last spent" comes from Triple Whale days with spend.
- Table 3 roles use warehouse "First Click" and "Last Click"; Locus's own tag uses first click vs last platform click, which runs higher on the last side, so a few "Both" ads would read "Closer" in the app. Not compared ad by ad.
- Why Meta counts 56% more orders than last click (view-through is my reading).
- Creator vs brand is by name pattern; a creator ad without `trybe=` outside the creator campaign would be counted as brand made.
- 19 ads have no format from Meta in Triple Whale; I called them "mostly UGC video" from their names and 3 second views, not from Meta.
- Add to cart rate uses Triple Whale pixel add to carts over visits; Meta's own add to cart count will differ.
- AI tag accuracy: never checked by a person.
- The mock canvases (`MetaTopAds.dc.html`, `CreativeAnalysis.dc.html`) were not opened in this pass; overlap claims rest on round 6's menu and the live code.
- Whether the "off" openers' first click credit is recent journeys or very old clicks (lifetime window): not split by click date.
- Google and TikTok: nothing checked.
