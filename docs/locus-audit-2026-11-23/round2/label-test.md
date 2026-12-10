# Label test: a cold read of the new Locus menu

Date: 2026-11-23. Round 2 of the Locus audit.

## How this was done

1. I read only two keys of `docs/locus-audit-2026-11-23/gameplan.json`: `menu` and `renames`. Nothing else.
2. For every label I wrote what I would expect behind it, first as a Shopify brand owner who has never seen Locus (brand menu), then as a new agency hire (agency menu). I used the label alone, not the purpose line, because a rail shows only the label.
3. Then I opened `gameplan.md` (sections 3, 4 and 5.2) and checked each guess against what the page really is.
4. Ratings: **clear** (guess matched, no second reading), **vague** (could be two or three things), **odd** (wording made me stop).

What is a guess: every "cold guess" is my reading, one reader, not a test with real clients. The "other platforms" notes in section 6 are from memory and were not looked up today. Everything else is cited to a file and line.

Short form used below: `json` = `gameplan.json` key `menu` or `renames`; `md:NNN` = `gameplan.md` line NNN.

## 1. The answer

- 49 labels read (22 agency tabs, 24 brand tabs, 3 top bar and foot items) [json menu; md:167, md:202].
- About half are clear on a cold read. 14 are vague. 9 are odd.
- The 9 odd ones: **Us or everyone, Load ads, Sale now, Our margin by client, How we work, Brand file, Check the numbers, Kept, Ads that end with a sale**.
- The biggest problem is not single words. It is word families that sit too close: Results / Reports / Ad results; Suggested changes / Changes made; Sales / Sale now / Offers; Live now / On now / Running / Live; Today used four times; Health used three times.
- Three labels repeat their own group: Calendar > Calendar, Reports > Reports, Sales > Sales (tab and section). Home > Home and Requests > Requests do not show on screen because a one-page rail item has no tab row [md:132].
- 24 mismatches between what the label promises and what the page holds. The worst: **Us or everyone** (I read it as a sharing setting), **Live now** under Ads (it also holds email sends, flows and the site offer [md:116]), **Shared links** under Reports (it holds creator hub links, Discord joins and onboarding forms [md:331-349]), **Production** (a brand owner reads factory), **Sales** (Products and Stock are hidden inside it [md:178]).

## 2. Agency menu, label by label (read as a new agency hire)

| Group > Label | What I expected (cold) | Rating | Sounds like | What it really is | Match |
|---|---|---|---|---|---|
| **All brands** (group) | A list of every brand | clear | Clients > All clients | All-brand boards [md:140-142] | Yes |
| Today | What I must do today | vague | Tasks; Creators > Today; Meetings > Today; brand Home | Which brands need someone today [md:140] | Partly. It is about brands, not my to-dos |
| This month | Each brand's month so far | clear | Brand Results > Month | Month plan board, plus Profit, Customers, Sales, Email and SMS boards [md:141] | Partly. The page is every all-brand board, not only the month |
| Us or everyone | A sharing switch: who can see this, us or everyone | odd | Shared links; Tasks > Everyone | "Was the day off for everyone, or only for us?" A market check [md:142] | **No** |
| **Ads** (group) | Ad accounts | clear | none | Same | Yes |
| Suggested changes | Changes someone suggests. Unclear who: Locus, the client, or a teammate | vague | Changes made; Requests | Locus's suggested ad changes, Yes does it [md:143, md:86] | Mostly |
| Live now | Ads running right now | clear | "Running" in Production; "On now" section | What is on in every ad account [md:144] | Yes in agency view |
| By platform | Numbers split by Meta, Google, TikTok | clear | Ad results | Spend and delivery by platform, sales from Triple Whale [md:145] | Yes |
| Load ads | A loading state, or upload files | odd | Library; Production | Finished ads waiting to go into Meta, paused. Nothing goes live from it [md:146, md:89] | Partly |
| Changes made | A log of edits | clear | Suggested changes (same two words, flipped) | What we changed, with undo. Also Google and Klaviyo email changes [md:147] | Partly. Email changes sit under Ads |
| **Creative** (group) | Ad creative work | clear | none | Same | Yes |
| Production | Ads being made | clear for a hire | "Factory orders" [md:249] | Every brand's ads in production and what is stuck [md:148] | Yes |
| Creators | Creator and influencer program | clear | none | Creator videos in, approved, live, sold [md:149] | Yes |
| **Calendar** (group) | A calendar | clear | Tasks due dates | Same | Yes |
| Calendar (tab) | The same thing as the group | clear, but a duplicate | Its own group | Every brand's next 13 weeks [md:150] | Yes. No tab row out of season [md:132], so the duplicate only shows in season |
| Sale now | A sale we are running, or "sell now" | odd | Sales; Offers; Live now | The live sale tracker: goal, pace, raise or hold. Named after the season [md:151] | Partly |
| **Reports** (group) | Client reports | clear | Results; Ad results | Reports and daily updates [md:152] | Yes |
| To send | Reports waiting to go out | clear | Its own first section "To send" | Daily updates and reports waiting to be sent [md:152] | Yes. Tab and section share one name |
| Shared links | Links to shared reports | vague | none | Every public link of about 15 kinds, incl. creator hub, Discord join, connect link, onboarding form [md:153, md:331-349] | **No.** Most of it is not a report |
| **Clients** (group) | Our clients | clear | All brands | Same | Yes |
| All clients | Client list | clear | All brands; repeats the group word | Each client: results, open asks, last contact. Sections Health, Logins [md:154] | Yes |
| Requests | Things clients asked for | clear | Tasks | Open asks both ways, oldest first [md:155] | Mostly. It also holds what we asked the client |
| Meetings | All meetings | clear | none | Client meetings only. Team meeting starts from Tasks, creator call from Creators, kickoff from Production [md:156, md:317-323] | Partly. A hire looking for the Monday team meeting will not find it here |
| New clients | Recently signed clients | vague | All clients; repeats the group word | Prospects and onboarding [md:157] | Partly. Prospects are not clients yet |
| **Mobius** (group) | Our own company | clear | Agency settings | Mobius's own business [md:158-162] | Yes |
| Billing | Invoices | clear | none | Retainers paid, late, coming up [md:158] | Yes |
| Our margin by client | What we make on each client | odd (4 words, over-explained) | Brand Results > Profit | What each client pays and what Mobius keeps [md:159] | Yes |
| Team | Staff list | clear | Brand settings > People | People, access, scorecard [md:160] | Yes |
| System health | Is Locus up | vague | All clients > Health; Brand settings > Check the numbers | Outages, failed jobs, integrations [md:161] | Yes |
| How we work | A culture or values page | odd (3 words) | Help | The written steps for repeat jobs (SOPs, the playbook) [md:162] | Partly |
| Tasks (top bar) | My to-do list | clear | Requests; Today | Everything owed, Mine and Everyone [md:163] | Yes |
| Ask Locus (top bar) | A chat box | clear | none | Same [md:164] | Yes |
| Agency settings (foot) | Settings | clear | Mobius | Brands, sending, Ask Locus, profile [md:165] | Yes |

Section words in the agency menu that need a look:

| Section | Problem | Source |
|---|---|---|
| Watching (Suggested changes) | Watching what? I guess it means "inside the wait window". Gameplan itself flags it | md:257 |
| Ours / Everything (Changes made) | "Ours" is unclear from a client's seat | md:259 |
| Not sending (To send) | Reads as an error state. I guess it means "skipped on purpose" | md:152 |
| Scorecard | Used twice: Creators and Team | md:149, md:160 |
| Waiting for a yes (Creators) | 4 words. "To approve" says it | md:149 |
| Health (All clients) | Third use of health | md:154, md:161, md:481 |
| Month (inside This month) | Agency tab is "This month" with section "Month"; brand tab is "Month" with section "This month". Flipped | md:141, md:176 |
| Loaded (Load ads) | Fine, but with "Load ads" it deepens the loading-state reading | md:146 |

## 3. Brand menu, label by label (read as a Shopify brand owner)

| Group > Label | What I expected (cold) | Rating | Sounds like | What it really is | Match |
|---|---|---|---|---|---|
| **Home** | A summary page | clear | Results > Month | How the brand is doing, what we did, what we need [md:175] | Yes |
| **Results** (group) | How we are doing | clear | Reports; Ad results | Month, Customers, Sales, Website, Leaks [md:176-180] | Yes |
| Month | This month's numbers | clear | Home; agency "This month" | This month against the plan, plus Plan, Profit, Costs [md:176] | Yes |
| Customers | Customer list, like Shopify's | vague | Shopify's Customers page | LTV against cost to get a customer; cohorts; repeat orders [md:177] | Partly. No list of people |
| Sales | Revenue | clear | Sale now; Offers; its own section "Sales" | What sold by day, plus Products and Stock [md:178] | Partly. I would never look for Products here |
| Website | My site's traffic | clear | none | Where visitors drop, by funnel, pages, search [md:179] | Yes |
| Leaks | A data leak or security problem | vague | none | Where money is lost, ranked, with the fix [md:180] | **No** on first read. Fine once learned |
| **Ads** (group) | My ads | clear | none | Same | Yes |
| Live now | Ads running now | clear | On now (its own section); Running | Meta, plus Google, TikTok, email sends, flows that are on, and the offer on the site [md:116, md:181] | Partly. It is wider than ads |
| Suggested changes | Not shown to a client | n/a | Changes made | Team only [md:182] | n/a |
| Changes made | What the agency changed | clear | Suggested changes | What we changed and why. Also email changes [md:183, md:327] | Mostly |
| Ad results | A table of ad numbers | vague | Results; Reports; By platform | A picture gallery of winning ads and angles, plus tests [md:184] | Partly. It is pictures, not a results table |
| By platform | Results split by platform | clear | Ad results | Spend and delivery from the platform; sales from Triple Whale. Google's campaigns and search terms live here. Amazon too [md:185, md:210] | Mostly |
| Load ads | Not shown to a client | n/a | | Team only [md:186] | n/a |
| **Email and SMS** (group) | Email and text marketing | clear (3 words) | none | Same [md:187-189] | Yes |
| Campaigns | Email sends. But "campaigns" also means ad campaigns | clear under this rail | Ad campaigns | What we sent and what is going out [md:187] | Yes |
| Flows | Automated emails, if I know Klaviyo. If not, nothing | vague | none | Automations and what each earns [md:188] | Yes for a Klaviyo user |
| List | A list of something | vague | none | Is the email list growing, and where from [md:189] | Partly |
| **Creative** (group) | Ad creative | clear | none | Same | Yes |
| Production | Making my product (the factory) | vague for a brand owner | Stock; "Factory orders" | The ad board: every ad from idea to approved [md:190, md:249] | **No** for an owner who makes goods |
| Creators (if on) | Influencers | clear | none | Creator videos to review, launch, live [md:191] | Yes. "(if on)" must never render |
| Library | Files | clear | none | Photos, footage, finished ads, reference ads [md:192] | Yes |
| **Calendar** (group) | A calendar | clear | none | Same | Yes |
| Calendar (tab) | The same thing as the group | duplicate | Its own group | Everything customers will see, and when [md:193] | Yes. Here the tab row does show, so it reads Calendar > Calendar |
| This week | This week's results | vague | Month; agency Today | What goes live this week and what is due for it [md:194] | Partly. It looks forward, the money tabs look back |
| Offers | Discounts | clear | Sale now | Every offer with its dates, all year [md:195] | Yes |
| Sale now | "Sell now", or a sale that is on | odd | Sales; Offers; Live now | The sale right now: goal, pace, offers [md:196] | Partly |
| **Reports** (group) | Reports sent to me | clear | Results | Same | Yes |
| Reports (tab) | The same thing as the group | duplicate | Its own group | Weekly, monthly, daily, as sent [md:197] | Yes |
| Shared links | Links I can share | vague | none | Every page shared for this brand [md:198] | Partly |
| **Requests** | Things I asked for | clear | none | What we need from you and what you asked us [md:199] | Yes |
| **Brand settings** (foot) | Settings | clear | none | Facts, goals, connections, people [md:200] | Yes |

Brand settings sections:

| Section | Cold guess | Rating | Real | Source |
|---|---|---|---|---|
| About | Company facts | clear | Same | md:200 |
| Brand file | A file I download | odd | Onboarding answers, research, voice | md:215, md:455-457 |
| Goals and ad rules | Targets | clear, 4 words | Goals and the ad rule settings | md:200 |
| Integrations | Connected apps | clear | Same. The page's own purpose line says "connections" | md:200 |
| Check the numbers | A calculator, or an audit of my books | odd | The tracking and data health check (old id `health`) | md:251, md:481 |
| People | Who has a login | vague | The season call sheet: who is who at the brand. Logins are under Client access | md:301, md:200 |
| Slack and sending | Notification settings | vague | Team only | md:200 |
| Client access | Logins | clear | Team only | md:200 |

Other section words:

| Section | Problem | Source |
|---|---|---|
| Profit (Month) against the rename to "Kept" | The renames list says one word, Kept, for the bottom line. The menu still has a section called Profit in both views. Two words survive | json renames last row; md:176, md:141, md:918 |
| Kept | Odd on a cold read. Every owner says profit | md:261 |
| Cohorts | Jargon. Shopify owners may know it (guess) | md:254 |
| Search (Website) | Site search or Google search? I cannot tell from the menu. Leaks has "Search terms" too | md:179, md:180, md:101 |
| On now (Live now) | Says the tab name again | md:181 |
| Running (Production) | A fourth word for live: Live now, On now, Running, and Live in Creators | md:190, md:272 |
| Ready to judge | Vague. "Tests" says it | md:258 |
| Community | Vague. It is Discord | md:256 |
| Ads that end with a sale | Odd. It is the lock on ads tied to a sale or drop | md:287 |
| Today (Creators) | Fourth use of Today | md:191 |

## 4. The pairs I was asked to test

| Pair | Same thing on a cold read? | Verdict |
|---|---|---|
| Results vs Reports | Close. Both start with R, both mean numbers. Results = live pages, Reports = sent documents | Keep both, but only if "Ad results" goes. Three R-words is one too many |
| Sales vs Sale now | Yes, they collide. One letter apart | The season tab should always carry the sale's own name ("Black Friday"). Never show the words "Sale now" [md:248 already leans this way] |
| Calendar inside Calendar | Duplicate | Rename the tab. In brand view the row is visible [md:193] |
| Reports inside Reports | Duplicate | Rename the tab "Sent". A client only sees sent reports anyway [md:214] |
| Changes made vs Suggested changes | Yes. Same two words flipped; they scan alike in a rail | Use two different head words: Suggestions and What changed |
| Ad results vs By platform | Yes. Both read as "ad numbers, split somehow" | Ad results is pictures of winners [md:184]. Call it Top ads. By platform becomes Platforms |
| Production vs Creative | Not the same, but an owner reads Production as the factory | In progress (or keep Production, since Asana and Slack already say it [json renames, Make > Pipeline]) |
| Offers vs Sale now | Related, not the same. Offers is the year-round list; the season tab is a live tracker | Fine once the season tab has the sale's name |
| Requests vs Tasks | A client never sees Tasks, so no clash for them. A new hire will ask "is a client request a task?" | Keep both words. A request that waits on us should also show in Tasks (not confirmed in the gameplan that it does) |
| Home vs Month | Overlap. Both answer "how are we doing" | OK: Home is the one-line verdict and 4 tiles [md:218], Month is the detail. Name the tab "This month" in both views so it matches |
| Today (x4) | All brands > Today, Creators > Today, Meetings > Today, plus the old "Today" rail | Keep it for All brands only. Creators > "To review"; Meetings > "Up next" |
| Health (x3) | Client health, System health, the tracking health check | Clients: "Health" stays. System health becomes Status. Check the numbers becomes Tracking |
| Live / On / Running | Four words for one state | One word: Live |

## 5. Every mismatch, in one list

1. **Us or everyone**: read as a sharing or permission switch. It is a market check [md:142].
2. **Live now** sits under Ads but lists email sends, flows and the site offer [md:116].
3. **Changes made** sits under Ads but holds Klaviyo email changes [md:147, md:327].
4. **Shared links** sits under Reports but most of its 15 link kinds are not reports [md:331-349].
5. **Load ads**: nothing goes live from it; it loads paused [md:89]. "Load" can read as a loading state [md:245].
6. **Ad results**: I expected a table. It is a picture gallery [md:184].
7. **By platform** holds Google search terms and an Amazon report under an Ads rail [md:185, md:210, md:399].
8. **Production**: a brand owner reads manufacturing [md:249].
9. **Sales** hides Products and Stock. An owner looking for "Products" has no rail word to follow [md:178].
10. **Customers** is not a customer list. It is customer value [md:177].
11. **Leaks**: first read is a data leak [md:180].
12. **This month (agency)** is five boards, not only the month plan [md:141].
13. **This week** looks forward; Month looks back. Same shape of label, different kind of page [md:194].
14. **Meetings** holds client meetings only [md:317-323].
15. **New clients** starts with prospects, who are not clients [md:157].
16. **People** in Brand settings is a contact sheet, not logins [md:301].
17. **Check the numbers** is the tracking check [md:481].
18. **Brand file** is three documents, two of them team only [md:215].
19. **Kept vs Profit**: the rename says Kept; the menu says Profit [md:918 against md:176].
20. **Month vs This month** flip between the two views [md:141, md:176].
21. **To send** is both the tab and its first section [md:152].
22. **Sales** is both the tab and its first section [md:178].
23. **Today (agency)** is about brands, not the reader's own to-dos; those are in Tasks [md:140, md:163].
24. **Requests (agency)** holds asks in both directions, not only client requests [md:155].

Things that are not labels and must not render as text: "(if on)", "(Cole only)", "(top bar)", "(foot)", "(team)", "(Lucky)", "(in season, named after the season)" [json menu].

## 6. How other tools name the same things (from memory, not checked today)

This is a guess-grade section. `market.md` in the same folder is the checked source and I did not open it for this test.

- Shopify admin uses single nouns: Home, Orders, Products, Customers, Marketing, Discounts, Analytics. A Shopify owner already knows "Customers" as a list of people and "Discounts" for offers.
- Klaviyo uses Campaigns, Flows, and Lists and segments. So Campaigns and Flows are safe for Klaviyo users; "List" alone is thinner than Klaviyo's own wording.
- Meta Ads Manager uses Campaigns, Ad sets, Ads. So "Campaigns" under an Ads rail would clash; under Email it is fine.
- Creative tools such as Motion lead with "top" wording for winning ads. "Top ads" is the common shape.
- The pattern across all of them: one noun per label, no verbs, no sentences. "Us or everyone", "How we work", "Check the numbers" and "Our margin by client" break that pattern.

## 7. Replacement menu

Rules applied: shortest plain word that fits, max 2 words, no tab repeats its group, one word per idea across the whole app. Bold = changed.

### Agency view

| Rail | Tabs |
|---|---|
| **Brands** (was All brands) | Today, This month, **Market check** (was Us or everyone) |
| Ads | **Suggestions**, Live now, **Platforms**, **To load**, **What changed** |
| Creative | **In progress** (was Production), Creators |
| Calendar | **All dates** (was Calendar), [the sale's own name, e.g. Black Friday] |
| Reports | To send, **Links** (was Shared links) |
| Clients | **Overview** (was All clients), Requests, Meetings, **New business** (was New clients) |
| Mobius | Billing, **Margin**, Team, **Status** (was System health), **Playbook** (was How we work) |
| Top bar | Tasks, Ask Locus |
| Foot | Agency settings |

### Brand view

| Rail | Tabs |
|---|---|
| Home | (one page) |
| Results | **This month** (was Month), Customers, Sales, Website, **Money leaks** (was Leaks) |
| Ads | Live now, **Suggestions** (team), **What changed**, **Top ads** (was Ad results), **Platforms**, **To load** (team) |
| **Email** (was Email and SMS; SMS shows as a chip inside) | Campaigns, Flows, **Subscribers** (was List) |
| Creative | **In progress**, Creators, Library |
| Calendar | **All dates**, **Week ahead** (was This week), Offers, [the sale's own name; if it has none, **Current sale**] |
| Reports | **Sent** (was Reports), **Links** |
| Requests | (one page) |
| Brand settings | About, **Brand brief** (was Brand file), **Goals**, **Connections** (was Integrations), **Tracking** (was Check the numbers), **Contacts** (was People), **Notifications** (team), **Logins** (team) |

### Section words

| Where | Now | Replace with |
|---|---|---|
| Suggestions | To decide, Watching, Done, Settings | To decide, **Waiting**, Done, Settings |
| What changed | Ours, Everything | **By Mobius**, **All** |
| Top ads | Gallery, By angle, Ready to judge | Gallery, By angle, **Tests** |
| Live now | On now, Starting soon, Ended in 7 days, Everything | **Live**, Starting soon, **Just ended**, **All** |
| To load | Ready, Scheduled, Loaded | Ready, Scheduled, **In Meta** |
| This month | This month, Plan, Profit, Costs | **So far**, Plan, Profit, Costs |
| Sales | Sales, Products, Stock | **By day**, Products, Stock |
| Customers | Overview, Cohorts, Repeat orders | Overview, Cohorts (keep, show "by first month" under it), Repeat orders |
| In progress | Board, List, Running | Board, List, **Live** |
| Creators (agency) | Scorecard, Waiting for a yes | Scorecard, **To approve** |
| Creators (brand) | Today, Videos, People, Community, Brief | **To review**, Videos, People, **Discord**, Brief |
| To send | To send, Sent, Not sending | **Waiting**, Sent, **Skipped** |
| Meetings | Today, To review, Past | **Up next**, To review, Past |
| Suggestions > Settings | Ads that end with a sale | **Sale ads** |
| Bottom line word | Kept | **Profit** everywhere |

### Calls I am least sure of (taste, not fact)

- **In progress vs Production.** Production is already the word in Asana, Slack and the client page [json renames]. If the team's habit matters more than a brand owner's first read, keep Production.
- **Market check** is still vague. A cleaner fix is to drop the tab and show it as one line on Brands > Today, the way the brand Home already does [md:205, md:410].
- **Email** drops "SMS" to fit two words. If Cole wants SMS in the rail word, "Email and SMS" is the one fair exception to the two-word rule.
- **Money leaks vs Leaks.** One word is shorter; two words remove the data-leak reading.
- **Suggestions.** Under an Ads rail I avoided "To approve" on purpose: "Ads > To approve" reads as creative waiting for approval.
- **Links** under Reports still holds non-report links. The honest fix is structural: move it to the profile menu or Brand settings. That is a menu change, not a label change, so it needs Cole's word.

## 8. What Cole needs to approve from this test

1. The replacement menu in section 7, word by word. Best done as the tap-to-pick mock the gameplan already plans [md:236]; this test adds 20 more words to that mock.
2. Profit or Kept. One of them, everywhere.
3. Does the season tab always carry the sale's name (never "Sale now")?
4. Does Market check stay a tab or become a line on Today?
5. Where Shared links lives.
