# Round 8: The creative pipeline and client review

Written 2026-11-24. Read only: nothing in Locus, Meta, Frame, Asana or Slack was changed. One real client review link was opened in a browser (a plain page load, no name typed, nothing clicked that writes).

How to read the marks: **[V: source]** = I checked it myself, in the code, in the live Locus API or on the live page. **[NV]** = not verified, with the reason.

Paths are short: `ah/` = `account-health/worker/src/`, `profit/` = the front end folder.

---

## 1. The answers first

**Why Rob could not review.** The link worked. The page opened, with no login, and showed his 16 ads. What it did not show was an Approve button. Locus only draws Approve and Ask for changes on a review link after someone on the team also presses a second, separate menu item called "Send to the client". Nobody pressed it on either Yak card. So Rob saw a page that said "Mobius will ask for your OK here when it is ready" and 16 ads labelled "For your notes". He did the only thing the page let him do: he opened each ad and typed "Approved!" as a note, 16 times, over four minutes. Locus filed those as 16 open notes, not as approvals. The card still says 0 of 16 decided.

- The gate in the page: `canCall = needs_client === 'ad' || client_sent_at` **[V: profit/review.html:102]**. With it false the page prints "Click an ad to see it full size and leave notes. Mobius will ask for your OK here when it is ready" and the chip "For your notes" **[V: profit/review.html:118, 136]**.
- The gate in the server: a guest decision is refused with "This card is not waiting for your OK" when the card was never sent **[V: ah/prodwork.js:997]**.
- Yak card 20 ("New Black Friday + Christmas ads from your inspo (16)"): `needs_client ""`, `client_sent_at null`, a share link exists, 16 comments from "robert knight", role client, kind note, bodies "Approved" / "Approved!", stamped 20:29:35 to 20:33:22 on Nov 24, every ad still status "review", `approved_by null` **[V: live, mcp production_card f40bf4e3fc784abb]**.
- Yak card 21 (the Rink Jacket ads): same state, and I loaded its link: "0 of 16 decided", every ad "For your notes", no Approve button anywhere, on desktop and at phone width **[V: live page, review.html?t=3430..., 2026-11-24]**.
- The button that copies the link tells the team "Client link copied. It opens with no login." and says nothing about the second step **[V: profit/prodsheet.js:844]**.
- Every Yak card on the board has `needs_client ""` today **[V: live, locus_get /api/production?act=brand_yak_sports]**.

So this is not a missing feature. Markup, pins, video time notes, versions, approve per ad and approve all are all built **[V: profit/review-ui.js:2-5, 19-20; ah/prodwork.js:992-1086, 1250-1271]**. It is one hidden switch that makes the whole thing look broken to the one person it was built for. That is worse than a missing feature, because the team believes they sent a review.

**Where files really live.** In Cloudflare R2, one bucket, `mobius-amb-media`, under `work/<brand id>/<card id>/<file id>-<file name>` **[V: ah/prodwork.js:1123; account-health/worker/wrangler.toml:71-73]**. Not Drive. Not Asana. Frame is a second copy for some brands.

**Are new folders made every time?** In R2, yes, by itself: every card gets its own prefix the moment the first file is uploaded, no person names anything **[V: ah/prodwork.js:1123, 1139]**. In Frame, a person still makes a concept folder per card by hand, named like "3 - Gold you never have to check", and Locus tries to find it by the card number **[V: ah/framesync.js header, lines 17-20]**.

**Are originals full resolution?** Locus keeps exactly the bytes that were uploaded and uses those bytes for Download and for the launch to Meta. But nothing checks that what was uploaded is big enough, and the review viewer shows a recompressed copy, not the original. Detail in section 3.

---

## 2. Where everything is stored, with evidence

| Place | What is really in it | Evidence |
|---|---|---|
| **R2 `mobius-amb-media`** | Every ad file on a card (all versions), brief inspiration pictures, the 600 and 1600 wide WebP copies. Also, in other prefixes of the same bucket: creator link clips (`amb/`), Studio images (`studio/`), ad covers (`cov/`), onboarding uploads (`onboard/`), Strategist files (`strat/`). | **[V: ah/prodwork.js:19, 636-650, 1123; account-health/CLAUDE.md "Covers live in R2"; profit/CLAUDE.md Ambassadors and Studio sections]** |
| **D1 (the database)** | The card (`p_br_batch`), one row per file (`p_work_file`: version, which ad, R2 key, name, type, size, who), every note and decision (`p_work_comment`: text, drawing shape, video second, kind). | **[V: ah/prodwork.js:66-75]** |
| **Frame.io** | One project per client with "Ad Concepts" and "Clips/B-Roll". Still where editors drop video for some brands. Locus pulls Frame files onto a card through the Frame link, and pushes its current version back into the Frame concept folder, moving old ones into "zz Old versions (do not launch)". | **[V: ah/boardauto.js:23-24, 604-650; ah/framesync.js header; profit/CLAUDE.md "Frame" under New client]**. Live example: Dartee card 441 has `asset_url https://f.io/MCdooaju` and three files with `by: "Frame"` **[V: live, production_card e67cf4b76cc64932]** |
| **Asana** | The task, its section, the brief text (written into the task as HTML while the mirror is on). No ad files. The Asana sync does not read task attachments at all. | Mirror is on today **[V: live, `"mirror":true` in /api/production]**. No attachment code: the word "attachments" does not appear in `ah/asana-brand.js` **[V: grep]**. Brief write: **[V: ah/prodwork.js:834-843]** |
| **Google Drive** | Per client: "Agreements" (signed PDFs) and "From the client" (their raw content). The "Final ads" folder was dropped on Oct 3. A card can carry a Google Doc brief link that is read once. Ad files do not go to Drive. | **[V: profit/CLAUDE.md "Drive has jobs" and "Final ads was dropped"; ah/prodwork.js:784-787]** |
| **Air** | The client's own brand library (real people, product photos). Read as a library source through a share link. Not part of production storage. | **[V: ah/assets.js:45; memory people-from-air]** |
| **The team's laptops, ChatGPT, Canva** | Where the ads are actually made before upload. Outside Locus. | **[V: Yak card 21 brief: "Each ad was made in ChatGPT"]**. Canva and laptop files **[NV]** |

So the honest picture for Cole: **there are three places a finished ad can be (R2 through Locus, Frame, someone's computer) and one place a brief can be twice (Locus and Asana).** Drive is not in the ad pipeline at all, which is right, and worth saying out loud so nobody goes looking there.

---

## 3. Full resolution: what is true today

What Locus does right:
- An upload is stored byte for byte. The request body goes straight into R2, no resize **[V: ah/prodwork.js:1139; 1144-1178 for big files in 24MB parts, no size limit]**.
- Download gives the original **[V: ah/prodwork.js:681, 689-702: `dl=1` skips the sized copy]**.
- Launch to Meta sends the original link, not a sized copy **[V: ah/launch.js:197, 203]**.
- Files pulled from Frame ask Frame for `media_links.original` **[V: ah/boardauto.js:600-601]**.

What is wrong:
1. **Nothing checks the size of what comes in.** There is no width, height or length recorded for a file, and no warning for a small one **[V: `p_work_file` columns, ah/prodwork.js:71-72; no dimension check found in prodwork.js or prodsheet.js]**. Cole's rule is 1080x1920 minimum and 4K source where it exists **[V: memory feedback-4k-no-zoom]**.
2. **The real Yak files are 1080 wide, not 4K.** Ad 21-1 v2 is a 1080x1350 JPEG of 260,200 bytes. That is the original, and it is what Meta would get **[V: live, measured in the browser from the original link]**. Card 21's 32 files run 148KB to 474KB; card 20's 16 files run 410KB to 1.1MB **[V: live, production_card]**. Pixel size of the card 20 files **[NV]** (only 21-1 was measured).
3. **The viewer does not show the original.** The big view is a 1600 wide WebP at quality 84 **[V: ah/prodwork.js:636, 646, 714]**. For 21-1 the viewer copy is 1080x1350 but 64,764 bytes against the original's 260,200: same pixels, four times more compression **[V: live, measured]**. A client judging sharpness is judging a copy. A true 4K file would be shown at 1600 wide.
4. **Old versions are deleted.** Once a card has been live 60 days, every version but the last is removed from R2 **[V: ah/prodwork.js:41, 1330-1356]**. That is fine for space, but it should be said on the card.
5. **MOV and ProRes** only play in the browser if Cloudflare Stream is switched on; otherwise they only download **[V: ah/prodwork.js:1181-1190]**. Whether Stream is on **[NV]** (memory says it needed Cole to turn it on, Oct 14).

Can the viewer zoom to 100%? **[NV]** I did not open the viewer, to avoid any write.

---

## 4. The life of a card today, step by step

Columns, in order: **Brief, Making, Review, Ready, Scheduled, Live, Off** **[V: ah/production.js:25-27]**. People move a card up to Ready. Meta moves it after that **[V: ah/boardauto.js:1-12]**.

| # | Step | Who or what moves it | Evidence |
|---|---|---|---|
| 1 | A card is born in **Brief**. Four doors: "New brief" in Locus (an Asana task is made behind it), a task typed in Asana and synced hourly, the ideas bot or Strategist, or Claude through the Locus tools. | Strategist, or a sync | **[V: ah/production.js:379 `localBrief`; ah/prodwork.js header items 1 and 7; memory work-in-locus]** |
| 2 | The brief is one written page. While the mirror is on it is also written into the Asana task. | Strategist | **[V: ah/prodwork.js:822-847]** |
| 3 | Someone drags it to **Making**. Asana moves to "Creative Studio". | A person | **[V: ah/production.js:118-150; ah/asana-brand.js:100]** |
| 4 | A file is uploaded on the card. It becomes version 1 of an ad. Which ad is read from the file name ("21-3 ..." = ad 21-3). The card jumps to **Review** by itself. | The upload | **[V: ah/prodwork.js:1090-1098, 1106-1115]** |
| 5 | Review exists only in Locus. In Asana the task stays in Creative Studio. | | **[V: ah/production.js:127]** |
| 6 | Each ad gets its own call: Approve, or Ask for changes (a note is required). | Anyone on the team, or the client | **[V: ah/prodwork.js:992-1022]** |
| 7 | Ask for changes: the card goes back to **Making** and the owner gets a Slack DM. A new upload of that ad is version 2 and reopens it. | The decision | **[V: ah/prodwork.js:1062-1066, 744-746]** |
| 8 | When every ad is approved the card goes to **Ready**. | The last approval | **[V: ah/prodwork.js:1044, 1057-1060]** |
| 9 | Optional and separate: "Send to the client" from the card menu flags the card as needing the client, with a due date three working days out. Only then can the client decide. | A person, by a menu item | **[V: ah/prodwork.js:850-862; profit/production.js:737]** |
| 10 | Optional and separate again: "copy the client link" makes a no-login link. It does not send the card. | A person | **[V: ah/prodwork.js:1212-1217; profit/prodsheet.js:844]** |
| 11 | The buyer loads the ads into Meta ("Launch N to Meta", or by hand). | Buyer | **[V: ah/launch.js; memory work-in-locus "BATCH LAUNCH BUILT"]** |
| 12 | **Scheduled**: the card's ads are in Meta and have not spent. **Live**: an ad spent in the last 3 days. Paused shows "Paused day N of 7". **Off**: paused 7 full days, and the Asana task completes. | Meta, hourly | **[V: ah/boardauto.js:1-17]** |

---

## 5. Where it breaks

Ranked by how much it hurts.

**1. Two buttons that should be one.** "Copy the client link" and "Send to the client" are different actions in different places, and the link is useless for approval without the other. This is the Rob problem. **[V: section 1]**

**2. Nothing tells the client.** "Send to the client" only writes a flag in the database and a system line on the card **[V: ah/prodwork.js:857-859]**. No Slack message, no email. It shows only to a client who has a Locus login and looks at "Needs you". A client with no login gets nothing unless a person pastes the link by hand. So the real sending is a person pasting a link in Slack, which is the step that skips the flag.

**3. Three different ways for a client to approve.** The no-login review link **[V: ah/prodwork.js:1250]**, the logged-in client Production page "Needs you" **[V: ah/prodwork.js:1224]**, and the Requests page, which has its own approval items for Studio ads, dates, offers and links **[V: account-health/CLAUDE.md "client requests and approvals", ah/requests.js]**. Plus Slack threads, which is where it actually happens. Nobody can answer "where do I approve" in one sentence.

**4. Team review and client review are the same column and the same button.** One approval, from anyone, team or client, sends the ad on **[V: ah/prodwork.js:1017-1022, 1044-1060]**. There is no "we checked it, now the client checks it". So either the client sees unchecked work, or the team approves and the client's yes is never recorded.

**5. The board does not match the work.** From Dartee's live board **[V: live, production_cards brand_dartee_golf]**:
- Cards 373 and 375 are **Live with 0 files**. The ads run in Meta; the card is empty. This is the "no files on cards" complaint, and it is real.
- Card 436 "Static Ad Template" sits in Making with no owner and no date. A template is on the board as if it were work.
- Three cards are called "Gifting" (426, 428, 432), two "Christmas" (427, 430), two "Does More Than a $150 Belt" (441, 442), two "Early Bird Sale". Nobody can tell them apart without opening them.
- Cards 395, 396, 407, 420 are in Scheduled and flagged **late**. They are done and loaded. "Late" keeps firing after the work is finished.
- Card 368 is titled "(static)" and typed Video.
- Card 395 holds 116 versions on one card. Reviewing 44 ads on one grid is not a review, it is a scroll.

**6. Frame pulls the wrong files onto cards.** Dartee card 441, in Making, due Nov 26, carries three videos named 431-1, 431-2, 431-3, added "by Frame" on Nov 19, five days before the card's current column date **[V: live, production_card e67cf4b76cc64932]**. They belong to another card. The pull follows any Frame link in the Asana text or asset link **[V: ah/boardauto.js:606-607]**, and that link is often inspiration or a copied template link **[V: memory media-buying-call, "frame-pull ... pulls the WRONG files"]**. Also: files pulled from Frame do not move the card to Review, because that path writes the file row directly **[V: ah/boardauto.js:642-646, no moveCard call]**. So 441 sits in Making with three ads "in review".

**7. Feed and story sizes count as separate ads.** Yak 21 is 8 ads in two sizes. Locus shows 16 ads and wants 16 decisions, because 21-9 to 21-16 are numbered as their own ads **[V: live, card 21 files and brief text "21-9 = story of 21-1"]**. The client approves the same idea twice.

**8. The client cannot see the words.** Headline and primary text are in the brief, folded away under "Read the brief" at the very bottom of the review page **[V: profit/review.html:139-141]**. A client approves the picture and never sees the caption that will run with it. Card 20 has no brief at all (`"blank":true`), so there are no words to see **[V: live]**.

**9. A card can reach Review with nothing behind it.** Card 20: no brief, no owner, no Asana task, no launch date **[V: live]**. Cards 20 and 21 have no owner.

**10. The review link never ends and cannot be turned off from the card.** One token per card, kept for good, no expiry, no passcode **[V: ah/prodwork.js:1212-1216]**. The page even has copy for "This review link was turned off" **[V: ah/prodwork.js:1255]** but I found no control that turns one off **[NV: not searched in every file]**.

**11. A client note is quiet.** A client's approval or change request posts to the brand's internal Slack channel **[V: ah/prodwork.js:1027-1035]**. A plain note is meant to post one line too **[V: ah/prodwork.js header item 5]**. Whether Rob's 16 notes reached Slack and anyone saw them **[NV]**.

**12. Two systems of record for the brief.** Locus page and Asana task, kept in step by a hash, with "Asana wins if someone edited there" **[V: ah/prodwork.js:12-13]**. Cole decided on Oct 13 to cut the Asana mirror after a week; it is still on six weeks later **[V: memory work-in-locus; live `mirror:true`]**.

---

## 6. How the review tools do it

Checked on each vendor's own help pages where I could. Marketing claims are marked.

| | Frame.io | Air | Ziflow | Filestage | Locus today |
|---|---|---|---|---|---|
| Open from a link, no account | Yes. Asks name and email on the first comment | Yes on public share links. Name or email prompt is an Enterprise setting | Yes, guests need no login or licence | Yes. Asks an email the first time | Yes. Asks a name |
| Comment at a time in a video | Yes, video pauses and the comment is stamped | Yes, timestamp and time range | Yes, to the second (frame accurate per their blog) | Annotations yes; time-coded video comments not confirmed in the docs I found | Yes (`at_sec`) |
| Draw or pin on the image | Yes | Yes (annotated comments) | Yes | Yes | Yes: pin, box, arrow, pen, highlight |
| Versions | Version stacks; the owner chooses if reviewers see all versions | Version history; how guests see it not confirmed | Compare mode, pixel by pixel, synced | A link can point at "latest" or at one exact version; side by side per a user review | Yes, automatic per ad, with Compare |
| Approve / request changes | Status per clip: Approved, In Progress, Needs Review, if turned on in link settings | Approved, Needs changes, In review; whether a guest can set it is not explicit | A decision menu; approve, request changes | Two buttons, Approve and Request changes, and the reviewer "finishes" the review. Can be switched off per reviewer | Yes per ad, plus Approve all. Hidden unless the card was "sent" |
| Link safety | Passphrase, expiry, invite only | Extra link settings on Pro and Enterprise | MFA for guests on some plan | Per reviewer group | None |

Sources: Frame.io help, [Sharing your files as a review page](https://help.frame.io/en/articles/414306-sharing-your-files-as-a-review-page) and [Review links explained for clients](https://help.frame.io/en/articles/1161479-review-links-explained-for-clients) (legacy pages; V4 sharing is documented separately). Air help, [Timestamp commenting](https://help.air.inc/en/articles/5579046-timestamp-commenting), [Share links](https://help.air.inc/en/articles/5968820-share-links), [Reviews and approvals](https://air.inc/features/review-approvals). Ziflow, [Reviewing a proof](https://www.ziflow.com/help/reviewing-a-proof), [Review proofs](https://help.ziflow.com/en/articles/5792032-reviewing-proofs), [comparison page](https://www.ziflow.com/alternative-pageproof). Filestage help, [Share content with reviewers](https://help.filestage.io/en/articles/9112521-how-to-share-content-with-reviewers-and-control-their-permissions), [Request a review decision](https://help.filestage.io/en/articles/5839306-how-to-request-a-review-decision), [Manage review links](https://help.filestage.io/en/articles/1459683-manage-review-links-for-files-and-versions). All read through search summaries on 2026-11-24, not opened page by page **[NV at page level]**.

What to steal, and it is short:
1. **Filestage: the link is the review.** If you hold the link you can decide. Turning decisions off is the exception, set on purpose. Locus has it backwards.
2. **Filestage: "finish the review".** The reviewer goes through everything, then presses one button. The team gets one message with the whole result, not 16 pings.
3. **Frame: name and email once, on the first comment**, not before you can look.
4. **Filestage: a link to "latest" and a link to "this exact version"** are different things. The client link should always be latest.
5. **Ziflow: compare locked together**, so scrolling or scrubbing one version moves the other.
6. **Frame: expiry and a passphrase** as link settings, off by default.

What not to copy: stages with named reviewer groups, routing rules, decision types beyond two. Mobius has one approver per brand. Two buttons.

Locus already matches these tools on the hard parts (drawing, video time, versions). It loses on the easy part: letting the person press yes.

---

## 7. The design

### 7.1 The card, cut down to what is used

A card is **one batch of ads for one brand that launch together**. Keep that.

**On the card face (the board):** number, title, format chip, owner's initials, one date, one state chip, file count. That is what the round 7 Production mock already draws **[V: mocks/project/Production.dc.html text]**.

**Inside the card, four parts, in this order:**

| Part | What it holds | Changes from today |
|---|---|---|
| **1. Ads** | Every ad as a tile: newest version, its sizes together, its status, its note count, its headline and primary text under it. Approve / Ask for changes on each. Approve all. Download all. | Sizes grouped under one ad. Copy shown per ad. |
| **2. Brief** | The one written page. | Unchanged. It is good. |
| **3. Notes** | One thread: comments, drawn notes, decisions, system lines. | Unchanged. |
| **4. In Meta** | The ads this card became, with spend and the result chip (Winner / Keep / Loser). | Already there as the delivery panel **[V: ah/boardauto.js:326]**. Add the result chip (round 6). |

**Fields that stay:** number, title, brand, format, owner, **due** (ads due), **launch** (goes live), who must approve (team only, or team then client), client state.

**Cut:**

| Cut | Why | Evidence it exists |
|---|---|---|
| The Asana link, "Original Asana text", the Asana mirror | Second copy of the brief and the column. Cole decided to cut it on Oct 13. | **[V: ah/prodwork.js:808, 812, 1277-1305]** |
| The Google Doc brief link | Read once on first open, then never used. | **[V: ah/prodwork.js:784-787]** |
| The Frame link, the Frame pull, the Frame sync | Frame becomes read only history (7.4). It puts wrong files on cards today. | **[V: ah/boardauto.js:526-680; ah/framesync.js, 241 lines]** |
| The old 17 field brief form and its converters | Thrown out on Oct 14; only kept to convert old cards. Convert what is left once, then delete. | **[V: ah/prodwork.js:131-289]** |
| "Send to the client" as a separate menu item, and "copy client link" as another | One button (7.2). | **[V: profit/production.js:737; profit/prodsheet.js:844]** |
| The Requests page as a place to approve Studio ads | One place to approve ads: the review page. Requests keeps dates, offers and asks. | **[V: account-health/CLAUDE.md, requests.js `what: studio`]** |
| "Late" on anything at or past Ready | Late means the ads were not made in time. After Ready it is noise. | **[V: Dartee 395, 396, 407, 420]** |
| Template cards on the board | A template is a starting page inside New card, not a card. | **[V: Dartee 436]** |
| Legacy columns on `p_br_batch` from the old Brand tab (`level`, `variable`, `hypothesis`, `why`, `legacy_json`) | Likely unused by Production. | Columns exist **[V: profit/worker/migrations/brand-001.sql:64-74]**. Whether anything still reads them **[NV]**: check before dropping. |

**Add, small:**
- Width, height and length saved for every file at upload, shown on the tile ("1080 x 1350", "0:22"). A yellow mark under 1080 wide. A "4K source" mark at 2160 or more on the short side.
- A card cannot leave Making without an owner and a due date. A card cannot go to the client without a headline and primary text for every ad (the same rule the batch launch already enforces **[V: memory work-in-locus, "an ad with no headline/primary text in the brief is refused"]**).
- One card, 20 ads at most. Over that, Locus offers to split it. 116 versions on a card is where review dies.

### 7.2 The pipeline stages

Eight stages. The only new one is that Review becomes two.

```
 PEOPLE                                                            META
 Brief  >  Making  >  Team review  >  Client review  >  Ready   |  Scheduled  >  Live  >  Ended
```

| Stage | Means | Who moves it in | How |
|---|---|---|---|
| **Brief** | The idea is written, nothing is being made | Strategist | New card |
| **Making** | Someone is making it | Strategist or the maker | Assign an owner and a due date. The card will not move without both |
| **Team review** | Files are up. Mobius checks them | Nobody. It moves itself | First upload of an ad file, from any door (upload, Studio, Claude). Today the Frame door skips this |
| **Client review** | The client has it | The reviewer on the team | **One button: "Send to client"**. It makes the link, turns decisions on, and writes the Slack message as a draft for Cole to send (he sends client messages himself: memory feedback-draft-before-client-send). Skipped for brands set to "team only" |
| **Ready** | Approved. Waiting to be loaded | Nobody. It moves itself | The last ad is approved by whoever the brand needs |
| **Scheduled / Live / Ended** | In Meta | Meta, hourly | Unchanged. Rename "Off" to "Ended": the round 7 mock already says Ended |

Rules that make it hold:
- **A link always lets its holder decide.** There is no state where a client holds a link and has no buttons. If the team is not ready, they have not made the link yet.
- **Changes asked by the client** send the card back to Making with the client's notes as a checklist on the card. Each fixed note is ticked. A new upload goes to Team review first, then back to the client with one press, and the client's page opens on "2 ads changed since you looked".
- **Per brand setting, one line:** "Who approves ads: Mobius only / Mobius, then [name]". Lucky and I&G are "Mobius only" today in practice **[NV: per brand practice not checked]**.
- **Waiting clocks on the card face:** "Client, 4 days" and "Team, 1 day", as the mock shows. After 3 working days waiting on a client, Locus drafts a nudge.
- **Late** is only shown in Brief, Making and the two reviews.

### 7.3 The client review page

One page. Opens from a link. No login. Works on a phone first, because Rob was on his phone.

**What the client sees, top to bottom:**

```
+----------------------------------------------------------------------------------+
| Yak Sports                                               Reviewing as Rob  [edit] |
+----------------------------------------------------------------------------------+
| Black Friday: Rink Jacket ads                       3 of 8 decided   [=====---]   |
| 8 ads. Goes live Thu Nov 26. Please look by Wed Nov 25.                           |
|                                                 [ Approve the 5 that are left ]   |
+----------------------------------------------------------------------------------+
|                                                                                  |
|  +------------------------------------+   Ad 21-3              v2 of 2 [Compare] |
|  |                                    |   Feed 4:5  |  Story 9:16                |
|  |                                    |   ------------------------------------   |
|  |        THE AD, AS LARGE AS         |   Headline                               |
|  |        THE SCREEN ALLOWS           |   Buy one, get one 50% off               |
|  |        (2) pin        (1) pin      |   Text                                   |
|  |                                    |   Black Friday at Yak: buy one, get...   |
|  |   click anywhere to leave a note   |   Goes to  yaksports.com/pages/black...  |
|  +------------------------------------+   ------------------------------------   |
|   [100%]  [Fit]  [Download original]      Notes (2)                              |
|                                           1  Rob: logo is too small        Reply |
|                                           2  Rob: can this say Nov 30?     Reply |
|                                           ------------------------------------   |
|                                           [  Approve  ]   [ Ask for changes ]    |
|                                                                                  |
+----------------------------------------------------------------------------------+
| [21-1 ok] [21-2 ok] [21-3 *] [21-4] [21-5] [21-6 changes] [21-7] [21-8]   < >    |
+----------------------------------------------------------------------------------+
```

- **One ad at a time, large.** A strip of all ads along the bottom with a tick, a cross or a dot. Arrow keys on a computer, swipe on a phone. The grid of small tiles stays as the overview, one tap away.
- **The words that run with the ad sit beside it**: headline, primary text, landing page. The client approves the whole ad, not a picture.
- **Sizes of one ad are tabs on that ad** (Feed 4:5, Story 9:16). One decision covers them. Yak 21 becomes 8 decisions, not 16.
- **Click the image to pin a note.** A numbered pin lands where they clicked, a box opens, they type, Enter. That is the default tool and the only one shown at first. Box, arrow and pen live under "More tools". Clients pin; designers draw.
- **Video:** play bar under the video with a dot for every note. Tapping the video pauses it and opens the note box stamped with that second ("0:07"). Tapping a note jumps the video to it. A pin on the paused frame is optional.
- **Two buttons per ad: Approve, Ask for changes.** Ask for changes needs at least one note; any pins already left count, so the client is not asked to type it twice. Approve can carry a note ("fine, but fix the date").
- **Approve the N that are left**: one press, one confirm line that says the number. Never approves an ad that has an open change request.
- **Versions:** "v2 of 2" and a Compare switch that puts v1 and v2 side by side, locked together. When the team sends a new version, the notes from the old one show as ticked or still open, so the client checks their own list.
- **100% and Fit.** 100% loads the original file, not a copy. Download original is always there.
- **Name and email once**, asked at the first decision or note, not before looking. Remembered on that device.
- **A finish line.** When every ad has a decision: "All 8 decided. 6 approved, 2 with changes. Mobius has it." One Slack message goes to the team with the whole result. Until then, decisions are saved as they are made, and the team sees a quiet count, not a ping per ad.
- **Changing their mind:** every decided ad has "Change".
- **If the link is old:** it always opens the newest version of that batch. If the batch is already live, the page says so and shows what went live.

**On a phone:**

```
+---------------------------+
| Yak Sports      3 of 8    |
| [=====----]               |
+---------------------------+
|                           |
|                           |
|       THE AD, FULL        |
|       WIDTH               |
|       tap to pin a note   |
|                           |
|                           |
+---------------------------+
| Ad 21-3   Feed | Story    |
| Buy one, get one 50% off  |
| Notes 2              v2 > |
+---------------------------+
| [ Approve ] [ Changes ]   |   <- fixed to the bottom, thumb height
+---------------------------+
   swipe left and right for the next ad
```

- One ad per screen. Swipe to move. The two buttons are fixed at the bottom at all times.
- Tap the ad to pin. The note box rises from the bottom as a sheet with the keyboard (memory phone-native-feel).
- "Notes 2" opens the notes as a bottom sheet.
- Approve moves to the next undecided ad by itself. Rob's four minutes of typing becomes eight taps, or one.
- After the last ad, the finish screen, with "Approve the rest" offered on the way if he stops early.

**What the team sees for the same batch** is the same viewer with two extra things: "Send to client" (or "Take it back"), and the list of who decided what and when. Same component for both, which is already how it is built **[V: profit/review-ui.js:5-7, modes team / client / guest]**.

**Link safety, small and off by default:** turn a link off from the card; an optional end date; one link per batch. No passcodes unless a client asks.

**How much of this exists:** the viewer, pins, drawing, video seconds, versions, Compare, per ad decisions, approve all, the name prompt, the phone layer and the no-login route are built **[V: review.html, review-ui.js, prodwork.js:1250-1271]**. New work: decisions always on for a link holder; copy beside the ad; sizes as tabs; the finish step and single Slack summary; 100% from the original; pin-first tools; two review stages; link off and end date. This is a rework of one page and one gate, not a new product.

### 7.4 Where files are stored and how they are named

**One home: R2, through Locus.** It already is. Say so, and stop the second copies.

| Thing | Where | Rule |
|---|---|---|
| Every ad file, every version | R2, on the card | Originals, byte for byte, never resized |
| Final version of every ad | R2, kept for good | Shown on the client's "Your ads" page and in the Ended library |
| Older versions | R2 | Kept until 60 days after the batch goes live (today's rule), and the card says "older versions removed on [date]" |
| Raw footage, shoots, B-roll | Frame, until moved | Not ads. A Library job, outside this round |
| Client's own content | Drive "From the client", or their Air | Unchanged |
| Signed agreements | Drive "Agreements" | Unchanged |
| Briefs | Locus only | Asana mirror off |

**Frame:** stop writing to it and stop pulling from it. Keep paying or downgrade until the footage is moved, and **never delete a Frame project or folder**: review links die with it, about 110 did on Oct 3 **[V: memory frame-review-links]**. Whether editors (Ravo, William) still rely on Frame for making video, as opposed to review, **[NV]**: ask them before the switch.

**Naming.** People should never name a folder again. The card is the folder. Locus names files on the way out:

```
<Brand>_<card>-<ad>_<size>_v<version>.<ext>
Yak_21-3_4x5_v2.jpg
Yak_21-3_9x16_v2.jpg
Dartee_441-2_9x16_v1.mp4
```

- On upload, the team keeps doing what works today: start the file name with the ad number ("21-3 anything.jpg") **[V: ah/prodwork.js:1090-1098]**. Add: Locus reads the size from the pixels, not the name, and groups 4:5 and 9:16 of the same ad number together.
- A file with no ad number is not guessed. Locus asks "which ad is this?" once, with the card's ads as buttons.
- Download all gives a zip named `Yak_21_Rink-Jacket_approved_2026-11-25.zip` with the clean names inside. This is what the buyer loads and what a client can keep.
- The Meta ad name keeps its own rule ("21-3 | Still") **[V: memory work-in-locus]**.

**Full resolution, enforced:**
- Record width, height, length, file size at upload.
- Under 1080 on the short side: refused for the client link, with the reason. This is Cole's floor **[V: memory feedback-4k-no-zoom]**.
- Shown on every tile, so "is this the 4K one" is answered by reading, not by downloading.
- The 600 and 1600 copies stay for the grid and the fit view. 100% and Download always use the original.

---

## 8. What I would do, in order

1. **Today, no build:** on Yak cards 20 and 21, press "Send to the client", then Rob's same links show Approve. Turn his 16 "Approved!" notes on card 20 into 16 approvals so the card moves to Ready. Both are writes, so they need Cole's yes.
2. **One line, this week:** a review link always allows decisions (`canCall` true whenever the token is valid; drop the 403 for guests). This alone ends the Rob problem for every brand.
3. **One button:** "Send to client" = make link + turn on + draft the Slack message. Remove the two old controls.
4. **Split Review into Team review and Client review**, with the per brand setting.
5. **The review page rework** in 7.3: copy beside the ad, sizes as tabs, pin first, finish step, phone bar, 100% from the original.
6. **File facts at upload** (pixels, length) and the 1080 floor.
7. **Stop the Frame pull**, then the Frame sync. Fix card 441 by hand.
8. **Turn the Asana mirror off** after Black Friday week. Then delete the converters.
9. **Board clean-up:** rename the twin cards, archive the template card, cap a card at 20 ads, "Late" only before Ready.

What I would not build: reviewer groups, routing rules, a third decision type, passcodes, a client login requirement, a Drive export. Each one is a way to recreate the hidden switch.

---

## 9. Not verified

- Whether Rob's 16 notes produced Slack lines and whether anyone saw them.
- Pixel sizes of Yak card 20's files (only 21-1 v2 was measured: 1080x1350).
- Whether the viewer can zoom to 100% today (viewer not opened, to avoid any write).
- Whether Cloudflare Stream is on for MOV and ProRes.
- How many cards across all brands have ever been "sent to the client" (needs a database count; no read route found for it). On Yak today it is none.
- Whether any control turns a review link off.
- Whether the old `p_br_batch` columns are still read anywhere.
- Whether editors still need Frame for making video.
- Which brands in practice have a client approve ads.
- The four vendors' features were read from search summaries of their help pages, not each page in full. Ziflow's exact decision labels, Filestage's time-coded video comments and Air's guest approval are the weakest three.
- Why Dartee 441 carries card 431's Frame files (copied link or template): the effect is verified, the cause is not.
- Canva and laptop copies of finished ads.
