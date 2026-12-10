# Name search for Locus (round 12)

Date: 2026-11-24. Read-only research. Nothing in the app was changed.

## The answer in five lines

1. **Halfturn** is the best name. It is the Mobius story in two plain words, and there is no live US trademark for it in software.
2. Its plain .com is taken, and a small soccer app already uses the name on halfturn.app. That is the risk to weigh.
3. **Sameside** is the safest strong name. No software product found, and the .com is openly for sale.
4. **Wholeturn** is the only good name where .com, .app and .io are all unregistered today.
5. Do not sell the product as Locus. A modifier domain does not fix the trademark problem. Keep Locus as the in-house name until launch.

I am not a trademark lawyer. Before money is spent on a name, a lawyer should run a full clearance search. What I did is a first screen.

## How the checks were done, and what they prove

| Check | Source | What it proves | What it does not prove |
|---|---|---|---|
| .com | `https://rdap.verisign.com/com/v1/domain/NAME.com` (404 = no record) | REGISTRY LOOKUP. 404 means the registry has no record right now. | Not a purchase. A registrar may still price it as premium, or it can be taken tomorrow. |
| .app | `https://pubapi.registry.google/rdap/domain/NAME.app` | REGISTRY LOOKUP, same limits. | Same. |
| .io | `https://rdap.identitydigital.services/rdap/domain/NAME.io` | REGISTRY LOOKUP, same limits. | Same. |
| Existing product | Web search plus opening the live site on each domain | CONFIRMED only where I opened a page and read it. | A search that finds nothing is not proof nothing exists. |
| Trademarks | USPTO Trademark Search data (the JSON service behind `https://tmsearch.uspto.gov/search/search-information`), live marks only, word mark match, then filtered to classes 9, 42 and 35 | CONFIRMED for exact words and spaced forms ("halfturn", "half turn"). | Does not catch sound-alikes, misspellings, logos, state marks, unregistered (common law) use, or marks outside the US. |

Notes on the tools:

- `rdap.org` does not serve .io. It returned 404 "No RDAP service is available" for every .io name, including github.io. Those results were thrown away. All .io results below come from the Identity Digital registry directly. VERIFIED.
- `rdap.org` rate limited (429) part way through .app. I reran every .app name on Google's registry directly. No result below is a guess. VERIFIED.
- Justia returned 403 to automated requests, so I used USPTO data instead. VERIFIED.
- Each registry was tested with a nonsense name (returned 404) and a known name (returned 200) so the 404s can be trusted as "no record".

## What I found first: plain .com names are gone

I ran about 430 names through the .com registry. Every real word and almost every clean two-word name is registered. That includes every name on the first list of 84: halfturn, halftwist, oneband, oneside, sameside, throughline, keel, helm, tiller, daybook, callsheet, onepane, emberline, inkline, and so on.

Size of the problem: the choice is not "which plain .com is free". The choice is one of these three:

- A strong name on a modifier .com (halfturnhq.com) or on .app / .io.
- A strong name whose .com is for sale (sameside.com, oneband.com, lampblack.com).
- A weaker coined name that is free everywhere (wholeturn, turnhelm, plainband).

## The long list (100 shown of about 430 checked)

All .com results are REGISTRY LOOKUPS from 2026-11-24. "Taken" means the registry holds a record.

**Mobius-linked (one band, one side, a half turn)**
Halfturn (taken), Halftwist (taken), Oneband (taken), Singleband (taken), Oneside (taken), Onesided (taken), Oneedge (taken), Onesurface (taken), Sameside (taken), Oneloop (taken), Oneturn (taken), Wholeturn (FREE), Turnhalf (FREE), Fullturn (taken), Noseam (taken), Oneseam (taken), Edgeless (taken), Sideless (taken), Bothsides (taken), Crosscap (taken), Lemnis (taken), Continuum (taken), Unbroken (taken), Infold (taken), Plainband (FREE), Bandandturn (FREE).

**Real words (steering, measuring, ink, ember)**
Keel, Helm, Tiller, Bearing, Vantage, Datum, Plumb, Sextant, Lodestar, Quorum, Roster, Docket, Fathom, Gauge, Waypoint, Ordinate, Kiln, Hearth, Cinder, Selvedge, Soundings, Binnacle, Trimtab, Obverse, Lampblack, Pilotlight, Stillpoint, Centerline. All taken.

**Two-word, plain**
Daybook, Callsheet, Runsheet, Callboard, Clearcall, Nextcall, Onepane, Brandroom, Adroom, Oneroom, Plainsight, Openbook, Longtable, Headroom, Chartroom, Topsheet, Tearsheet, Boxscore, Scoreline, Evenkeel, Samesheet, Oneledger, Yourcall, Plainfigures, Underoneroof. All taken. Free: Todayscalls, Sameledger, Putinink.

**Ember and ink (the look)**
Emberline, Inkline, Emberdesk, Inkdesk, Emberhelm, Inkhelm, Embermark, Inkmark, Emberpoint, Whiteink, Wetink, Inkstone, Burntumber. All taken. Free: Turnink, Emberbed, Embersum, Emberribbon, Inkkeel, Keelember.

**Coined**
Lokus, Numera, Kallo, Brandle, Halvern, Turnel, Bandro, Lociq, Locora, Keelo, Tillr, Inkra, Kelm, Uniband, Monoband. All taken. Free: Turnhelm, Bandhelm, Bandkeel, Keelturn, Loopkeel, Agencykeel, Brandtiller.

**Locus with a modifier**
Taken: getlocus, uselocus, trylocus, withlocus, joinlocus, golocus, heylocus, mylocus, runlocus, onelocus, locushq, locusapp, locusdesk, locusos, locushub, locusagency, locusboard, locusplatform, locusmarketing, locusdigital, locusgrowth, locuslabs, locusteam, teamlocus, locusone, locusbase, locusgrid, locusdaily, locusworks, locusroom, locusops. Free: thelocusapp, locusforagencies, locusforbrands, locusbymobius, mobiuslocus, locussuite, locusstack, locusdash, locusadmin, locusway, locuscalls, locusbook, locusink, locusember, locusband, locusturn.

## The hard cut

Rules used to cut:

- Must be sayable once on a call and spelled right.
- Must not sound like a design toy or a mascot.
- Must work for an agency and for a single brand. No "agency" or "ad" in the name.
- Must not name his agency. (Mobius itself is out. It would also tie the product to Mobius Digital.)
- Must not be a word a big software company already owns.

Cut on sight: Helm (Kubernetes Helm), Vantage, Fathom, Gauge, Quorum, Docket, Roster, Datum, Continuum, Waypoint (all owned by known software products). Tiller (Tiller Money, finance spreadsheets). Plumb, Kiln, Hearth, Cinder (crowded). Onepane, Adroom, Brandroom (name the feature, date fast). Pilotlight, Lodestar (overused). Ember names (the color is one gradient, not the brand). Coined names like Kallo or Numera (mean nothing, and the owner asked for plain).

## The 12 that got the full check

Every row: .com, .app, .io registry lookups, a web search, opening the live sites, and a USPTO live mark search. All done 2026-11-24.

### 1. Halfturn
- **Domains (registry lookup):** halfturn.com TAKEN (registered 2009-10-23, eNom, expires 2027-10-23, no site answers). halfturn.app TAKEN. halfturn.io TAKEN. FREE: halfturnhq.com, gethalfturn.com, usehalfturn.com, halfturnapp.com, tryhalfturn.com, halfturnco.com.
- **Existing product (CONFIRMED, I read the page):** `https://halfturn.app/` is "Half-Turn, player self-evaluation for soccer clubs". Live, invite only, per-team subscription. `https://halfturn.io/` shows only the word "HalfTurn". Web search found no other software called Halfturn.
- **Trademarks (CONFIRMED for exact words):** No live mark for HALFTURN. One live mark with "half turn": HALF TURN DESIGNS, serial 99786608, classes 14, 18, 28 (jewelry, luggage tags, ornaments). Nothing in 9, 42 or 35.
- **Verdict:** Keep. Best story. Real risk is the soccer app.

### 2. Sameside
- **Domains (registry lookup):** sameside.com TAKEN but for sale. CONFIRMED: the page title is "Sameside.com for sale" on NamePros. Price not shown. sameside.app TAKEN, sameside.io TAKEN (neither serves a site). FREE: samesidehq.com, usesameside.com.
- **Existing product:** Two web searches found no software or company called Sameside. UNVERIFIED that none exists.
- **Trademarks (CONFIRMED):** SAME SIDE SELLING, reg 5678299, class 35, Ian Altman LLC (business consulting, a sales book). SAMESIDE STUDIO, serial 98617657, class 16 (paper goods). Nothing in 9 or 42.
- **Verdict:** Keep. Cleanest strong name.

### 3. Oneband
- **Domains (registry lookup):** oneband.com TAKEN, held by a domain seller. CONFIRMED: the page calls it a "Strategic-Grade domain name", which means expensive. **oneband.app FREE. oneband.io FREE.** Also free: onebandhq.com, getoneband.com, useoneband.com.
- **Existing product (CONFIRMED on the App Store listing in search results):** "OneBand", a small free iOS app for music bands to share tracks and rehearsals.
- **Trademarks (CONFIRMED):** ONEBAND RESISTANCE TRAINING SYSTEMS, classes 25 and 28 (fitness bands). No live "ONE BAND" mark. Nothing in 9, 42 or 35.
- **Verdict:** Keep. Legally light. Meaning is the weak spot.

### 4. Wholeturn
- **Domains (registry lookup):** wholeturn.com FREE. wholeturn.app FREE. wholeturn.io FREE.
- **Existing product:** Web search found nothing by this name. UNVERIFIED that none exists.
- **Trademarks (CONFIRMED):** Zero live marks for WHOLETURN or "whole turn".
- **Verdict:** Keep as the clean fallback.

### 5. Chartroom
- **Domains (registry lookup):** chartroom.com TAKEN (2005, no site answers). chartroom.app TAKEN, chartroom.io TAKEN (no sites). FREE: chartroomapp.com, usechartroom.com.
- **Existing product:** Two searches found no software called Chartroom. The search engine rewrote the word to "chatroom" both times. That is a finding in itself.
- **Trademarks (CONFIRMED):** One live mark, THE CAPITAL CHART ROOM LTD, class 36 (financial planning). Nothing in 9, 42 or 35.
- **Verdict:** Keep, fifth. People will hear "chatroom".

### 6. Lampblack
- **Domains (registry lookup):** lampblack.com TAKEN, for sale at HugeDomains (page redirects there; price not read). lampblack.app TAKEN, lampblack.io TAKEN. FREE: lampblackapp.com, getlampblack.com.
- **Existing product (CONFIRMED):** `https://lampblack.app/` is a live writing app for manuscripts.
- **Trademarks (CONFIRMED):** Zero live marks.
- **Verdict:** Cut. Cold word, needs explaining (it is the soot ink is made from), and software already uses it.

### 7. Daybook
- **Domains:** daybook.com TAKEN (CONFIRMED live: a policy jobs board). .app TAKEN, .io TAKEN.
- **Existing product (CONFIRMED in search):** Daybook journal app (Daybook Labs Inc), Zoho Daybook, at least three more diary apps.
- **Trademarks (CONFIRMED):** THE DAYBOOK, reg 3317372, class 9 (US Navy museum magazine). No plain DAYBOOK in 42.
- **Verdict:** Cut. Too many apps share it. People will think "diary".

### 8. Callsheet
- **Domains:** callsheet.com TAKEN, .app TAKEN, .io TAKEN.
- **Existing product (CONFIRMED in search):** Callsheet (Casey Liss film database app, covered by TechCrunch 2023), CallSheet: Crew Calls, StudioBinder call sheets, OpenCallsheet.
- **Trademarks (CONFIRMED):** No live CALLSHEET mark in 9 or 42.
- **Verdict:** Cut. It is a film term and a known app. Shame, because "the calls to make" fits.

### 9. Keel
- **Domains:** keel.com TAKEN (CONFIRMED live: "Keel Systems"). .app TAKEN, .io TAKEN.
- **Existing product (CONFIRMED in search):** keel.so (operations platform, Boston and London), Keel GRC platform, Keel banking platform, Keel Health.
- **Trademarks (CONFIRMED):** 99 live marks with KEEL, 27 in classes 9, 42 or 35. Includes KEEL class 9 (Compsim, reg 2797694), KEEL class 9 (Keel Health, reg 8513119), KEEL class 42 SaaS pending (Osgood Advisory, serial 99837031).
- **Verdict:** Cut. Crowded and contested.

### 10. Throughline
- **Domains:** throughline.com TAKEN (live site). .app TAKEN, .io TAKEN.
- **Trademarks (CONFIRMED):** 15 live marks in 9, 42 or 35. THROUGHLINE (NPR, reg 6604863, class 9). THROUGHLINE class 42 project management SaaS, published for opposition (serial 99767891). THROUGHLINE CR, class 35, online advertising services (serial 99868650). THRULINE MARKETING, several registrations, class 35.
- **Verdict:** Cut. Worst trademark picture of the 12, and one mark is in advertising.

### 11. Topsheet
- **Domains:** topsheet.com TAKEN, .app TAKEN, .io TAKEN.
- **Existing product (CONFIRMED in search):** Topsheet, film and TV payroll and production software, a running company.
- **Trademarks (CONFIRMED):** EXECUTIVE TOP SHEET, reg 3785308, class 35 (data services).
- **Verdict:** Cut. A live software company owns the word in practice.

### 12. Even Keel
- **Domains:** evenkeel.com TAKEN (live page). .app TAKEN, .io TAKEN.
- **Trademarks (CONFIRMED):** EVEN KEEL, reg 3569329, class 42 (computer network management and monitoring). A second EVEN KEEL filed in class 35.
- **Verdict:** Cut. A registered class 42 mark with the exact words.

### Backups that are free everywhere (lighter check)
Turnhelm, Bandhelm, Plainband, Keelturn: .com, .app and .io all unregistered, zero live USPTO marks. Web search shows Turnhelm and Bandhelm are German words for kinds of helmet. They sound like a fantasy game. Plainband sounds like a wedding ring. Use only if everything above fails.

## Top 5, ranked

**1. Halfturn**
- Why: A Mobius strip is one band with a half turn. One half turn and the agency and the brand are on the same side. Two plain words, sounds like a tool, not a toy.
- Said aloud: "half turn". Clear on a call. Say "one word" once.
- Risk: MEDIUM. halfturn.com is held by someone since 2009. A live soccer app called Half-Turn sits on halfturn.app. Different market, but it is software, and unregistered use still counts. Launch address would be halfturnhq.com.

**2. Sameside**
- Why: A Mobius strip has one side. The pitch is the name: agency and brand on the same side, looking at the same numbers.
- Said aloud: "same side". Nobody will misspell it.
- Risk: LOW to MEDIUM. sameside.com costs money (for sale, price unknown). SAME SIDE SELLING is a live class 35 mark for sales consulting. A lawyer should look at that one.

**3. Oneband**
- Why: The literal Mobius line, one band. Reads as "one team". oneband.app and oneband.io are free today.
- Said aloud: "one band". Some will hear a music group or a wristband.
- Risk: LOW on trademarks, MEDIUM on meaning. The .com is priced as a premium name.

**4. Wholeturn**
- Why: The only name that is free on .com, .app and .io with zero marks and no product found. Go one whole turn round the band and you have seen both sides.
- Said aloud: "whole turn". A few will hear "hole turn".
- Risk: LOW. The cost is strength. It is a weaker echo of Halfturn.

**5. Chartroom**
- Why: The room on a ship where the course is set. Every chart, one room, and the calls get made there.
- Said aloud: this is the problem. It sounds like "chatroom". Search engines made the same mistake.
- Risk: MEDIUM. Clean on trademarks, but all three domains are taken and the name gets misheard.

## Is keeping Locus with a modifier domain defensible?

Short answer: fine in-house, not defensible as a product you sell.

**Finding L1. Live LOCUS marks cover SaaS and analytics. VERIFIED (USPTO data, 2026-11-24).**
- What: 39 live US marks contain LOCUS. 23 sit in classes 9, 42 or 35.
- Where:
  - LOCUS, reg 7519080, class 42, Mara Labs Inc. Goods include "Software as a service (SAAS) services featuring software for analytics" and "for sales planning and tracking".
  - LOCUS, reg 5407920, class 42, Mara Labs Inc. "Platform as a service featuring computer software platforms for data analytics tools".
  - LOCUS, reg 6739638, classes 42 and 35, Locus LP. SaaS for integrating business databases, and "Market research".
  - LOCUS and LOCUS ROBOTICS, reg 5187629 and 5387240, class 9, Locus Robotics Corp.
  - LOCUS X, reg 6653997, class 42, Locus Social Inc.
- Why it matters: The product is analytics SaaS for business. Mara Labs' wording names analytics and sales tracking SaaS outright. A new LOCUS filing in class 42 would likely be refused, and a public launch invites a letter. Mara Labs runs locus.sh and was reported in search results as acquired by Ingka Group (IKEA), so it has the means to enforce. UNVERIFIED on the acquisition, I saw it only as a site banner in search results.
- Fix: Do not launch the sold product as Locus. Pick the new name before any public pricing page, app store listing or marketing site exists.
- Size: S to decide. The rename itself is its own project (see L3).

**Finding L2. A modifier domain does not change the trademark. VERIFIED by reasoning, not by a lawyer.**
- What: getlocus.com or locushq.com still presents the mark LOCUS. Adding "by Mobius" (LOCUS BY MOBIUS) helps a little but the shared word stays the dominant part.
- Where: all the good modifiers are taken anyway. getlocus, uselocus, trylocus, withlocus, joinlocus, golocus, heylocus, locushq, locusapp, locusos, locushub all return a registry record. Free ones are clumsy: thelocusapp.com, locusforagencies.com, locusbymobius.com, locussuite.com.
- Why it matters: The plan would cost a clumsy address and still carry the full legal risk.
- Fix: Drop this option.
- Size: S.

**Finding L3. Locus is fine as the in-house name for now. VERIFIED.**
- What: Today it runs for one agency on `locus.go-mobius-digital.com` behind a login. That is low exposure.
- Why it matters: No need to rename this week. But the name is in page titles, Slack posts, the change log text ("Claude Code (Cole)", "From the Buyer list"), emails to clients and 13 client invites. Every week adds more places.
- Fix: When the v5 build names things, put the product name in one config value, not in strings. Then the rename is one line. This fits the "nothing hard coded" rule for the agency and brand editions.
- Size: S if done in v5 from the start. L if done later across profit/index.html and the workers. UNVERIFIED count of strings, I did not grep the app for this report.

## What to do next

1. Pick between Halfturn and Sameside. (S)
2. Register the cheap defensive domains the same day, before anyone else reads this file. The repo is public, so this list is public once pushed. For Halfturn: halfturnhq.com, gethalfturn.com, usehalfturn.com. For Sameside: samesidehq.com, usesameside.com. For Oneband: oneband.app, oneband.io. For Wholeturn: all three. Each is about the price of lunch. (S)
3. Ask a price for sameside.com (NamePros) and send one quiet inquiry on halfturn.com through a broker, not from a Mobius email. (S)
4. Have a trademark lawyer run a full search on the pick, then file an intent-to-use application in classes 9 and 42. (M, outside cost)
5. In v5, read the product name from one setting. (S)

## Limits of this report

- Registry lookups are a snapshot from 2026-11-24. They can change any hour.
- I could not see sale prices for sameside.com, oneband.com, lampblack.com or halfturn.com.
- The USPTO search matched exact words only. It did not test sound-alikes such as HALF-TERN or SAMESYDE, or logos.
- No check was made outside the US, in app stores directly, or on social handles.
- "No product found" means two web searches and the three domains. It is not a guarantee.

## Sources

- Verisign .com RDAP: https://rdap.verisign.com/com/v1/domain/halfturn.com (same pattern for every .com)
- Google Registry .app RDAP: https://pubapi.registry.google/rdap/domain/halfturn.app
- Identity Digital .io RDAP: https://rdap.identitydigital.services/rdap/domain/halfturn.io
- USPTO Trademark Search: https://tmsearch.uspto.gov/search/search-information (serial and registration numbers above can be typed in to confirm)
- https://halfturn.app/ and https://halfturn.io/
- https://oneband.com/ , https://sameside.com/ (redirects to NamePros), https://lampblack.app/ , https://keel.com/ , https://www.daybook.com/ , https://throughline.com/ , https://locus.sh/
- OneBand iOS app: https://apps.apple.com/us/app/id6758581722
- Callsheet coverage: https://techcrunch.com/2023/08/07/callsheet-for-ios-offers-a-less-cluttered-ad-free-alternative-to-imdb
- Topsheet: https://topsheet.vercel.app/about
- Keel (keel.so): https://www.builtinboston.com/company/keel-keelso
