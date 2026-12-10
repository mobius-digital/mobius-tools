# Round 8: the AI tags on every ad. Are they right? Are they efficient?

Written 2026-11-24. Everything was read only. Nothing in Locus, Meta or the tag table was changed.

Marks: **[V]** = verified today, source named. **[NV]** = not verified.

Sample: the 40 biggest spending Dartee ads of the last 30 days (37 different creatives, 3 are the same image in two ad sets) and 20 Lucky ads (18 videos, 2 stills) from Lucky's 40 biggest spenders. 57 creatives, 6 fixed-list tags each = 342 tags. I looked at every cover Locus holds for them and read each ad's headline and primary text. Source: `GET /api/hub/creative?act=&days=30` (tags) and `GET /api/ad-creatives?ads=` (cover and copy). Covers are saved in the scratchpad at `tagcheck/dartee`, `tagcheck/lucky`, contact sheets in `tagcheck/sheets`.

---

## 1. Short answers

| Cole asked | Answer |
|---|---|
| Is the tagging correct? | **No. About two in three tags are right.** 225 of 342 right (66%), 43 plainly wrong (13%), 74 not checkable or a coin flip (22%). **[V: my own read of 57 covers]** |
| Which tags can I trust today? | **Offer** (0 wrong, but 10 unclear because "giveaway" and "BOGO" have no home in the list), **who is on screen** on stills (17 of 18 right), **the product** (43 of 57 right). |
| Which can I not trust? | **Format** (28 of 57 right), **Hook** (31 of 57), **Words on the ad** (31 of 57). And **every visual tag on a video**: it is a guess from one frame. |
| Is it efficient? | **Yes, almost too cheap.** All brands, all of November so far: **$2.08**. **[V: `/api/agency/economics?month=2026-11`, `ai.tagging` summed]** Cost is not the problem. Quality is. |
| Coverage | 80 of 80 ads I pulled had tags, and the last hourly run had nothing left to tag (`tagged: 0, failed: 0`). **[V: `/api/schedule-health`]** Whole-account count per brand: **[NV]**, the route cuts off at 60,000 characters. |
| Can the team fix a wrong tag? | **No.** There is no edit route and no screen. A wrong tag stays wrong for ever, because a creative is only tagged once. **[V: creative.js 160 to 190, no write route in worker.js]** |

**What I would do:** stop showing "Format", "Hook" and "Words on the ad" from the AI in "Which ingredients work" until the rebuild below ships. They are steering briefs on tags that are right about half the time. Keep Offer, Person and Product visible with a "tagged from the cover frame" note on videos.

---

## 2. How it works today

All from `account-health/worker/src/creative.js` unless named. **[V]**

| Thing | Fact | Line |
|---|---|---|
| Model | `claude-haiku-4-5-20251001`, 400 output tokens max | 22, 97 |
| What the model sees | ONE image: the 600px wide cover copy from R2. For a video that is one frame. Plus brand name, "video" or "image", video length when known, headline, first 1,200 characters of primary text, and **the ad name** | 94, 95, 49 |
| What it does not see | The video. A transcript. More frames. Other cards of a carousel. The landing page. The brand's product list. The brand's angle list. | 80 to 95 |
| The list | format (14 values), hook (10), person (4), product (4), text_on_image (3), offer (5), plus free text "message" and "notes" | 80 to 89 |
| Is the list enforced? | **No.** The prompt says "never invent a new one". The code takes whatever comes back. 2 of 80 ads carry a value that is not on the list: hook "limited time" (LG-EBF9-4W) and hook "price" (417 C). | 99 to 101, data |
| When | Every hour (`0 * * * *`), up to 150 creatives a run, biggest spenders first, only creatives that spent in the last 30 days and have no tag row | worker.js 8072, creative.js 160 to 167 |
| Once only | One row per creative (`asset_key`). Never read again unless the row is an error row older than a day. | 166 |
| Retries | None inside a run. A failure writes an error row and waits 24 hours. A creative with no cover yet is skipped silently, with no row, so that backlog is invisible. | 172 to 174, 183 to 187 |
| Stored | D1 table `ad_tag` (asset_key, act_id, media_type, tags_json, model, cost, tagged_at, err). `INSERT OR REPLACE`: no history, no prompt version, no "who". | 29, 181 |
| Read by | `profit/worker/src/hub.js` 1187 (joins tags onto every ad row), `profit/v2.js` 1652 `TAG_DIMS` and 1919 to 1954 ("Which ingredients work"), the ad sheet (v2.js 768), the card chips (840), the Strategist's read of an ad (874), and the **look-alike check** (hub.js 1127 to 1133: two ads are "alike" when format, hook, person, product and offer match) | |
| Cost | About $0.0015 a creative. Dartee November: $0.28. All brands: $2.08. | agency.js 163, economics route |
| Caching | None needed and none possible: the prompt is under the cache minimum. Not sent through the Batch API. | |
| Doc drift | `account-health/CLAUDE.md` says "40 tags" a run and "14 days". The code runs 150 and 30 days. | worker.js 8072 |

Format on the card is NOT the AI's. Since 2026-10-13 "Format" in the ingredients table is Meta's own video / static / carousel. The AI's 14 value "format" is still stored, shown in the ad sheet and the compare table (v2.js 917), and used by the look-alike check. **[V: v2.js 1647 to 1653]**

---

## 3. Accuracy, field by field

R = right, W = wrong, U = unclear (the cover cannot settle it, or two list values both fit).

| Tag | Dartee stills (18) | Dartee videos (19) | Lucky (20, 18 video) | All 57 | Right |
|---|---|---|---|---|---|
| Format (AI, 14 values) | 8 R, 7 W, 3 U | 9 R, 2 W, 8 U | 11 R, 3 W, 6 U | 28 R, 12 W, 17 U | **49%** |
| Hook | 14 R, 3 W, 1 U | 11 R, 1 W, 7 U | 6 R, 3 W, 11 U | 31 R, 7 W, 19 U | **54%** |
| Who is on screen | 17 R, 1 W | 11 R, 8 W | 17 R, 1 W, 2 U | 45 R, 10 W, 2 U | **79%** |
| The product | 17 R, 1 U | 10 R, 3 W, 6 U | 16 R, 1 W, 3 U | 43 R, 4 W, 10 U | **75%** |
| Words on the ad | 10 R, 1 W, 7 U | 7 R, 7 W, 5 U | 14 R, 2 W, 4 U | 31 R, 10 W, 16 U | **54%** |
| Offer | 10 R, 8 U | 19 R | 18 R, 2 U | 47 R, 0 W, 10 U | **82%** |
| **All** | | | | **225 R, 43 W, 74 U** | **66%** |

Stills are fine on what is physically in the picture. Videos are where it breaks: on Dartee videos "who is on screen" is wrong 8 times in 19.

### The wrong ones, with the ad

**Format**
- 13 of the 43 stills among the 80 ads pulled are tagged **"product demo"**. A still cannot demo anything. Dartee: 418-16 (a photo collage of a golfer), 389-6 (a pile of belts on a green), E25 (a worn belt with "BOGO 50% OFF"), E36 (a belt on lava), 378-4 (a belt close up). **[V: tag counts from the pull]**
- 3 single images on Lucky are tagged **"carousel of products"** (GW-3B4, GW-3B3, 440-9). They are one image showing several products.
- Dartee 373-15 and 389-19 are stills tagged **"unboxing"**.
- Dartee 291-3 UGC Remake (a video) is "studio product shot"; its twin 291-2, the same concept, is "unboxing".
- Dartee 418-42 (a video) is "lifestyle photo". Lucky Michael - 3 (a spin demo video) is "graphic or text-led".
- Lucky 331 A is "studio product shot" and 331 C is "product demo". Same template, same batch.

**Hook**
- Dartee JettSlepak 0825: the frame says "WHAT DOESN'T THIS BELT DO?" Tagged "bold claim". JettSlepak 0904 with "A BALL MARKER ON THE BUCKLE?" got "question". Same creator, same device, two answers.
- Lucky JesseStinnett: the frame says "Have you ever seen a gold putter before??" Tagged "bold claim".
- Dartee 418-16: the picture says "NEW DROP. Bubblegum Gator". Tagged "offer or price", because the headline field says "2nd belt 50% off". The tag mixes what the picture does with what the copy does and never says which.
- Dartee E36 (Volcanic Ash, BOGO): "bold claim". Dartee 389-10 ("This is $4,500 in belts", a giveaway): "result or proof". Lucky Michael - 3 ("1 HOP STOP", a result): "bold claim".
- 19 of 57 are unclear, almost all videos, because the hook of a video is the first three seconds of sound and picture and the model has neither. It falls back to "bold claim" from the headline: 25 of the 37 videos in the sample carry "bold claim".

**Who is on screen**
- "hands only" with no hands in the frame: Dartee AndyWilkerson, 291-3, JettSlepak a4cac66a, JettSlepak ae783156, AnnaBell, 409-2, 418-42; Lucky 417 C (a putter on grass).
- Dartee JettSlepak 0825 shows a whole man from behind: "hands only". Dartee 375-1 shows a tiny golfer under a giant belt: "hands only".
- The list has no value for "a body, no face" (a belt worn at the waist is most of Dartee's best work) or "a whole person, far away".

**Words on the ad**
- Same layout, two answers: Dartee 418-34 = "light", 418-04 = "heavy".
- "light" where the frame has no words: AndyWilkerson, CalebSchroeder, JettSlepak ae783156, 418-42, 409-2; Lucky PatrickBottinelli, 446 C.
- "heavy" for one line of caption: JettSlepak 0815, JettSlepak 0825.
- none / light / heavy is an opinion, not a fact. Nobody can brief from it. It should be the words themselves.

**Offer**
- Never plainly wrong, but the same Dartee BOGO 50% is filed three ways: "discount" (E38, 418-34, 418-04), "bundle or gift" (E25, E36, 418-26) and the giveaway as "limited time" (all 389s). So the ingredients table splits one offer into three rows and none reaches the judging bar on its own.
- The list has no "giveaway" and no "free gift with order".

**Message and notes (free text)**
- "Message" is a new string every time: "second belt half off", "buy one get one half off", "buy two belts save fifty percent", "buy one belt get half off second" are one offer. Free text cannot be grouped, so the field cannot rank anything.
- Lucky JesseStinnett: the video shows a gold PUTTER. Notes say "gold wedge", message says "premium wedges cost less direct". The copy under the video talks about wedges and the model believed the copy.
- Lucky MichaelKerr | Michael - 1: one mallet putter in the hand. Notes say "two gold wedges".

---

## 4. What is wrong by design

1. **A video is judged from one frame. 37 of the 57 creatives are videos.** The cover is whatever Meta hands back. In this sample **13 of 37 video covers are degraded**: 11 are a 320px square crop of a vertical video (captions cut in half: "RIGHT", "If a golfer is on your", "putter before??"), 1 is 160px wide, and **1 is Meta's grey play button placeholder**. **[V: image sizes in the contact sheets]**
2. **When the picture is useless the model makes one up.** Dartee 409-2 | Video has the grey placeholder as its cover. Its tags: hands only, product in use, light text, notes "hands demonstrate adjusting a belt ratchet mechanism against a clean gray background". None of that was visible. It was built from the headline "Can your belt do this?" and the grey box. Dartee 418-42 | Video's cover is an empty warehouse wall with a speck of a person: tagged "hands only", "in use", notes "Person wearing and adjusting a textured belt". **[V]** There is no "I cannot tell" value and no confidence, so a guess looks exactly like a reading.
3. **The ad name is fed to the model** (line 95). Names carry "UGC", "Still", "Video", creator names and product names, so tags partly echo our own naming instead of reading the creative.
4. **Copy tags are glued to the picture.** Hook, offer and message come mostly from the headline and primary text, but the row is keyed on the image or video (`asset_key`) and written from one ad's copy (`MIN(ad_id)`, line 164). The same video with a new headline keeps the old hook and offer.
5. **The list is not enforced and has holes.** Off-list values get through (2 of 80). Missing values the accounts need: giveaway, free gift, body without face, person far away, "cannot tell".
6. **Creator or brand made is not a tag.** Every split so far (rounds 6 and 7) guessed it from `trybe=` in the ad name or "Creator" in the campaign name. Locus already knows which production cards and Trybe uploads are creator videos. **[V: round7/creative-review.md line 56]**
7. **Which product, and how many, is not a tag.** Only "hero / in use / in background / not shown".
8. **The words in the image and the call to action are not read.** Only none / light / heavy.
9. **Carousels:** keyed on the creative id and tagged from the first card only (line 71). None were in this sample, so their accuracy is **[NV]**.
10. **No fix, no history, no version.** No edit route. `INSERT OR REPLACE` would wipe a human fix on any re-tag. No prompt version on the row, so after a prompt change nobody can tell old tags from new.
11. **Wrong tags leak downstream.** The look-alike check calls two ads "alike" on five of these tags. The Strategist is told "What is in the ad (AI tags)" as fact (v2.js 874). The ingredients table names a "Best" and "Worst" value with a pill.
12. **Small waste:** one D1 read per creative for the brand name inside the loop (line 177), one creative at a time, no Batch API. At $2 a month none of it matters.

---

## 5. The better process

Cost is so low that the right move is to spend 10 times more per ad and get tags a strategist can brief from. That is still under $20 to redo every account.

### What the model should see

| Creative | Shown to the model | How (all already in Locus) |
|---|---|---|
| Still | The full image at 1568px, not the 600px cover | `adOriginal` in creative.js 226 already fetches it |
| Video | **The video itself, watched once**, giving: the first three seconds described, the spoken hook word for word, the full transcript, every on-screen text line with its time, people, products, the end card and call to action. Plus 3 frames (0s, 3s, last second) for the tagger. | The ideas bot already does exactly this with Gemini (`ideas.js`, cached in `idea_media`, "about half a cent per new 60-second video" per account-health/CLAUDE.md). The mp4 comes from `adVideoSource` (page token). Creator videos Meta will not play come from the Trybe or production file Locus already holds. |
| Carousel | Every card (up to 6), in order | `object_story_spec.link_data.child_attachments` |
| Copy | Headline, primary text, description, button, landing page link | already in `ad_creative` |
| Brand context | The brand's product list (names and one photo each) and its angle list | Shopify products, `p_br_angle` |
| Not shown | **The ad name.** | remove from line 95 |

If the video cannot be fetched, tag from the cover with every visual field marked low confidence and "cover only". Never guess silently.

### The tag list (what Cole asked for)

Two rows per ad instead of one: **what is in the creative** (keyed on the image or video, tagged once) and **what the copy says** (keyed on a hash of headline + text, so a new headline gets new copy tags and nothing else is redone).

| Tag | Values | Source |
|---|---|---|
| Format | Meta's: video / still / carousel | Meta. Not AI. |
| Style | talking to camera / voiceover demo / unboxing / skit or story / product only / lifestyle photo / graphic with words / review or quote / before and after / comparison | AI, one list for video and one for stills ("demo" and "unboxing" cannot be picked for a still) |
| Made by | brand / creator, and the creator's name | **Not AI.** The production card or Trybe id, written at launch. Old ads: `trybe=` then a one time human pass. |
| Visual hook | What the first three seconds show (video) or what the eye lands on (still): one short line, plus a type: person talking / product close up / product in use / words first / odd or funny picture / result shown | AI from the watched video |
| Spoken or written hook | The first line, word for word, plus a type (question / claim / problem / result / offer / curiosity / social proof / how-to / new drop) | Transcript or image text. The type is judged on the creative, never on the headline field. |
| Person | none / hands / body, no face / one face / several people / far away, and "talks to camera" yes or no | AI |
| Products | How many (0, 1, 2, 3+) and **which**, picked from the brand's product list | AI with the product list. "Not on the list" is allowed. |
| Product role | hero / in use / in background / not shown | AI |
| Headline in the image | The exact words | AI reads the image. For video: the first on-screen line. |
| Call to action | The exact words, and where: in the image / end card / spoken / none | AI |
| Offer | none / percent or dollars off / buy one get one / free gift / bundle price / free shipping / giveaway / early access, plus the exact offer line, plus "deadline shown" yes or no | Copy and creative together. One offer = one value. |
| Angle | The test library's angle when the ad has a batch number (already built: hub.js 1183). Otherwise AI picks from the brand's own angle list or says "no match". Never a new invented angle. | Library first, AI second |
| Confidence | high / medium / low on every AI field, and "seen: full video / frames / cover only / image" | AI and code |

**Cut:** "Words on the ad" none / light / heavy, "notes", free text "message", the 14 value AI format, "carousel of products".

**Enforce the list in code:** ask for JSON with a schema (`output_config.format` with enum values) so an off-list value cannot be stored. Add "cannot tell" to every list.

### Confidence, and what the screens do with it

- Low confidence tags show grey with "check" and are **left out of "Which ingredients work"**.
- The ingredients table says how many creatives sit behind a row and how many were human checked.
- A weekly "12 tags to check" list per brand, lowest confidence and highest spend first. Two minutes for the strategist.

### Fix a tag in one click, and make it stick

- In the ad sheet every tag is a chip. Click, pick from the list, done. No form, no save button.
- Stored in a new table `ad_tag_fix` (creative or copy key, field, value, who, when). A read is always: human fix first, AI second. The AI row is never overwritten, so a re-tag cannot undo a person.
- Fixed tags show a small "checked" mark and count as high confidence.
- The brand's last 20 fixes ride along in the tagging prompt as examples ("for this brand a belt worn at the waist is 'body, no face'"), so the same mistake stops recurring.
- Clients see tags, never the fix control (round 7 rule).
- Adding a value to a list = one settings screen ("Tags we track"), not a code change. It triggers a re-tag of that one field only.

### Re-tag on change only

Each row keeps `input_hash` (the asset id or copy hash) and `version` (prompt + list version). The hourly job tags a row only when there is none, the hash changed, or the version is older than the current one. A list change re-runs just the affected field from the stored video facts and transcript, with no new video watch.

### Cost per 1,000 ads

| | Per still | Per video | Per 1,000 (half video) | Marks |
|---|---|---|---|---|
| Today (Haiku 4.5, cover only) | $0.0015 | $0.0015 | **$1.50** | **[V]** code formula and the economics route |
| New, Haiku 4.5 ($1 / $5 per million) | ~$0.006 | ~$0.014 (video watch ~$0.005 + tagging ~$0.009) | **~$10** | **[NV]** estimate from token sizes |
| New, Sonnet 5.5 ($2 / $10) | ~$0.011 | ~$0.023 | **~$17** | **[NV]** estimate |
| New, Sonnet 5.5 through the Batch API (half price on the Claude part) | | | **~$10** | **[NV]** estimate |

About 1,400 creatives were tagged across all brands in November (from $2.08 at $0.0015). Redoing all of them the new way is roughly **$15 to $25 once**, then a few dollars a month. I would use the better model: the tags feed briefs, and a brief built on a wrong tag costs a week of production.

### Before anyone trusts it

A 50 ad spot check per brand, by a person, on the new tags. Bar: 90% right on fixed-list fields, 95% on product and offer. The check is the same click-to-fix screen, so the checking IS the fixing. Until a brand passes, its ingredients table says "tags not checked yet".

---

## 6. Build order

1. **Today, no build:** hide AI Format, Hook and Words on the ad from "Which ingredients work"; add "tagged from the cover frame" on video cards; stop passing the ad name; enforce the list. Half a day.
2. `ad_tag_fix` + the click-to-fix chips in the ad sheet. This is the piece that makes every later mistake cheap.
3. "Made by" as a real field from the production card and Trybe id.
4. The new list, stills first (full image, product list, words read). Re-tag stills.
5. Videos through the existing video watcher, transcript stored. Re-tag videos.
6. Confidence on screens, the weekly check list, the 50 ad gate per brand.

**What I would cut from the plan:** the 14 value AI format, the notes sentence, the free text message, none / light / heavy, and any idea of "auto tags clients can filter by" before a brand has passed its spot check.

---

## 7. Not verified

- **Videos were judged from the same cover the model saw.** I did not watch any video. A tag I marked right on the cover can still be wrong for the video, so the true video accuracy is likely lower than shown.
- The sample is the biggest spenders, not a random draw. It is weighted to Early Black Friday stills and creator videos.
- My own calls are one person's read. About a fifth are marked unclear for that reason.
- Coverage for the whole account (how many creatives have no tags) per brand. All 80 I pulled were tagged and the queue was empty in the last run, but the full list could not be read through the tool's 60,000 character cut.
- Carousel tagging accuracy (none in the sample).
- Why 13 video covers are small or cropped. My reading is that creator and partner page videos fall back to Meta's `thumbnail_url`; not traced ad by ad.
- All new cost numbers are estimates from token sizes and list prices, not measured runs.
- Whether Haiku 4.5 or Sonnet 5.5 reaches the 90% bar on the new list. That needs the 50 ad test.
- Whether the video watcher's facts (`ideas.js`) are good enough as they are for tagging, or need their own prompt.
- Grunk, Bonk, Ice & Gold, Yak, VetriPaws, Party Patch were not sampled.
- Google and TikTok ads are not tagged at all today as far as creative.js shows (it reads Meta `ads` only); not checked further.
