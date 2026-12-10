# Round 11: is everything adjustable in settings?

Date: 2026-11-24. Read only. No code was edited, nothing was saved, sent or deployed. `profit/v5` was not opened.

Cole's ask: "This is a full app, everything should be adjustable practically in settings. That may be a good audit to do to make sure. It should be and act like an app people would pay for." The example was the time the Monday pre-read is sent.

How this was made: four readers each took one area (time and schedules, people and routing, rules and numbers, branding and connections) and read the code. This page joins their findings into one settings design. It builds on round8/settings-goals.md (the Goals screen and the tab structure), round8/alerts.md (every automated message), round10/people-tasks.md (Profile and Notifications) and round8/gameplan.md, and does not repeat them.

Paths: `AH/` = `account-health/worker/src/`, `PW/` = `profit/worker/src/`, `FE/` = `profit/`. A line cite means a reader saw it in the code today. **[NV]** = not verified. **[Checked]** = I re-read that line myself while writing this page.

---

## 1. The answer in 6 lines

1. **Not close.** The readers found about 100 separate things a person would expect to change (116 rows, about 16 of them the same thing found twice). About 15 have a real setting with a screen today. About 9 more have a setting the code reads but no screen to change it. About 55 are typed into the code and need a developer. About 20 should stay fixed on purpose (section 2e). These are my counts from the four lists, not a tool count.
2. **The Monday pre-read:** yes, it can technically go out at 12:00am, and it should be a setting. Today it is not one. No pre-read send exists in the current code outside the new build [NV: `profit/v5` not opened]; the mock says "Sends Sun 6:00pm" (docs/locus-audit-2026-11-23/mocks/project/LookE_Agenda.dc.html:109). The one send time that is adjustable today is the morning hour, and it accepts 0 (AH/worker.js:10432-10435 [Checked]), but midnight half works: two jobs read 0 as "not set" and fall back to 7am (AH/morning.js:63 [Checked], AH/actions.js:309 [Checked]), the My work DM stays at 5am (AH/mywork.js:235), and Sunday's Triple Whale numbers may not be in yet (AH/worker.js:3076).
3. **Time is the biggest gap.** Central time is typed into about 34 files (AH/worker.js:3489 and copies), the brand time zone is display only (FE/index.html:12067), one agency hour drives 8 jobs and every client message (AH/morningcard.js:41, AH/worker.js:8007-8053), and Monday, the 1st and "the 8:00 team call" are assumed in more than 15 places (AH/callnudge.js:48, :55-56).
4. **People are the second gap.** Cole is the owner in about 35 constants (email in about 25 files, Slack id in 9 or 10), the team list is typed in at least 13 places, "who runs which brand" has three sources that disagree (AH/mywork.js:48, FE/callscreen.js:788-789, AH/checkin.js:75-82), and every "needs a person" post tags Cole (AH/lane.js:80).
5. **Money rules are the third.** Each brand's Black Friday goal, goal return and break-even live in one code table (PW/season.js:490-497 [Checked]), "KPI 2.50x" is printed for every brand including Grunk at 3.0 (AH/standingdm.js:50, 81, 121), there are two sale ladders with different steps (PW/season.js:238-254 and :502-517), and the Meta spend limits and the 10% Past buyers cap are constants that write or cap real budgets (AH/standing.js:33, AH/metawrite.js:1299-1304).
6. **Nothing says "this agency".** There is no agency name, logo, colour, web address or owner setting at all (of about 90 settings keys the workers read, none is one of these). The fix is not 100 new switches. It is about 45 simple settings on four screens, about 20 more in "Advanced" folds, and about 20 things left fixed and shown as facts.

---

## 2. The settings map

Four screens. Each tab holds about 12 controls or fewer. Tab names follow round8/settings-goals.md section 7 where one exists. Two agency tabs are new here: **Agency** and **Client messages**.

Tags: **Exists** = a person can change it on a screen today. **Key, no screen** = the code already reads a setting but nothing lets you change it. **New** = typed in code today. "Owner" = the agency owner. "Admin" = a new second-in-command role (2b).

### 2a. Agency settings (8 tabs)

**Tab 1. Agency (new tab, 9 controls)**

| Setting | Default | Who | Today | Cite |
|---|---|---|---|---|
| Agency name | Typed at sign up | Owner | New. "Mobius Digital" is typed about 60 times in one file alone | FE/index.html:2303, 2395, 3011, 10712; FE/manifest.webmanifest |
| Logo | Locus mark | Owner | New | FE/index.html:11-14, 2302; FE/s.html:62; FE/share.js:268 |
| Accent colour (with a contrast check) | Locus blue | Owner | New. White text on today's blue already fails contrast | FE/index.html:73, :210; AH/standing.js:370 |
| Opening animation on or off | Off | Owner | New. Today it is a film of the Mobius logo | FE/mobius-loader.js:15-23 |
| Show "by {agency}" on client pages | On | Owner | New | FE/index.html:3011, 10712; FE/amb.js:2312, 2398 |
| Support email shown to clients | Owner's email | Owner | New | FE/index.html:2858, 2873; FE/share.html:37 |
| Name the bot posts under | Locus | Owner | New. Three names today | AH/alerts.js:267; AH/pulse.js:198; AH/worker.js:6028 |
| Agency time zone | Central | Owner | New. The single most copied constant | AH/worker.js:3489; AH/checkin.js:58; PW/season.js:141; FE/desk.js (13 uses) |
| Week starts on | Monday | Owner, set once at setup | New. Locked after the first weekly report, because stored weeks break if it moves | AH/worker.js:3555, :5212; AH/morningcard.js:317, :381; FE/calendar.js:474 draws Sunday first |

**Tab 2. Team (round 8's tab; one roster plus 8 controls)**

One row per person replaces at least 13 typed lists (AH/actions.js:73-76, AH/newclient.js:109-113, AH/checkin.js:32-45, AH/mywork.js:49, AH/meetings.js:174, AH/metaaccess.js:76, FE/actions.js:26-27, FE/calls.js:23-24, FE/callscreen.js:37-38, FE/prodsheet.js:21, FE/buyer.js:42, FE/leaks.js:118, FE/production.js:359). Fields on a person: name, short name, role, sign-in email, Slack account, colour, active, Meta login name, "posts a week plan only", "reach by DM", contractor. All New as one list. The photo, time zone and notifications belong to the person (2c).

| Setting | Default | Who | Today | Cite |
|---|---|---|---|---|
| People (the roster above) | Today's seven | Owner, Admin | New as one list | above |
| Agency owner, with a "hand over" step | The person who made the agency | Owner only | New. About 25 files carry Cole's email; some ignore the `OWNER_EMAIL` override | AH/agency.js:42, alerts.js:62, metawrite.js:39, clients.js:24; AH/worker.js:8718, 9819 |
| Role per person: Owner, Admin, Team, Contractor, Client | Team | Owner | New. Today three fixed roles, so money pages, client invites and client sends cannot be handed to a second person | PW/brandguard.js:5-33; AH/worker.js:8718, 8745, 8771, 9877 |
| Team email domains | The owner's domain | Owner | New. Typed in about 10 places; it is the login gate | PW/worker.js:103, 129; AH/worker.js:7210, 7242; AH/brandguard.js:35 |
| Invited teammates (outside the domain) | None | Owner, Admin | Key exists (`allowedEmails`); screen [NV] | PW/brandguard.js:35, 93 |
| Brands each person can see | All | Owner, Admin | Key exists (`userBrands`); screen [NV] | PW/brandguard.js:5-33 |
| Who can send to clients | Owner | Owner | Exists, but two choices only, and the War Room send ignores it | AH/worker.js:6131, 10383, 10417; AH/standing.js:517 |
| Who can approve ideas into briefs | Cole, Ahsan | Owner | New. An env var today; the refusal text names the two people | AH/ideas.js:101, 1385, 1437 |
| Who can see other people's work | Owner only | Owner | New | AH/mywork.js:100-112 |

Generated from the roster, never typed again: team roles inside AI prompts (AH/callscreen.js:208-211, AH/meetings.js:141, AH/strategist.js:61-62), the Slack id to name map (FE/callscreen.js:720), who is expected on a Meta ad account (AH/metaaccess.js:76, 100; the `metaTeam` key exists with no screen), who Locus may read Drive as (AH/asana-brand.js:36, 187).

**Tab 3. How we run ads (round 8's tab; 9 simple controls, one Advanced fold)**

| Setting | Default | Who | Today | Cite |
|---|---|---|---|---|
| Daily ad call rules (the seven numbers) | As today | Owner, Admin | Exists per brand. Round 8 found every brand holds the same values, so one agency copy with a brand exception | PW/brand.js:87-95 |
| New test rules: judge spend, judge days | $150 or 3x goal, 7 days | Owner, Admin | Exists | PW/brand.js:86-94 |
| Raise step on a Scale call | 20%, watch 3 days | Owner, Admin | New | PW/hub.js:625-626; AH/buyerlist.js:167 |
| Largest budget change in one step | 50% | Owner | New. Six copies; a screen always sends "big", so it only binds the AI today | AH/metawrite.js:43, 361, 1260; AH/googlewrite.js:116; AH/tiktokwrite.js:83 |
| Lead cost target (low, high) | $0.50, $0.75 | Owner, Admin | New at the agency. The brand override exists (`goal_cpl`), but the morning card ignores it | PW/brand.js:100, 127-128; AH/morningcard.js:55 |
| Sale scaling steps (one ladder) | 1.5x goal raise 50%, at goal raise 25%, under break-even cut 25% | Owner | New. Two ladders today with different steps | PW/season.js:502-517 [Checked]; PW/season.js:238-254 |
| Creator rules: videos to get an own set, wait days, raise step | 3, 3 days, 20% | Owner, Admin | New. Start budget, max live and demote days already Exist per brand | AH/creatorengine.js:34-39, 94-96; FE/trybe.js:287-289 |
| Launch days | Mon, Thu | Owner, Admin | Exists. The pattern to copy | AH/buyerlist.js:53, 83; FE/buyer.js:427 |
| Sale check-in times and dates | 9am, 3pm, 9pm; sale start to 4 days after | Owner | New. 2026 dates in code, in two copies that disagree | AH/standing.js:29, 32; PW/season.js:485 [Checked] |

*Advanced fold (shown closed, each with "back to standard"):*
- Opener guard: 1.3x first click, 2 sales (PW/hub.js:474-476).
- Best set guard: 25% of results, 3 results (PW/hub.js:510).
- Tracking gap line: 3 sales, 30% (PW/hub.js:685).
- Refresh rule: click rate down 20% (PW/hub.js:670-674).
- Slow set: fewer than 7 results a week (PW/hub.js:528-530).
- Test lose line 60%, 2 sales for a winner, 14 days stale (PW/brand.js:110, 131, 149, 166).
- Minimum budget read: 1.5x and 1.15x (AH/asana-brand.js:824-833).
- Stalled ad set: under $20 in 7 days (AH/buyerlist.js:230).
- Hold a raise under 70% of pace (AH/standing.js:133-135).
- Live check warning lines (AH/checknow.js:218-228) and the delivery alarm at 40% (AH/worker.js:7038, 7076).
- Website benchmarks (AH/leaks.js:60-66).
- Sources that count as email or text (PW/season.js:500 [Checked]).
- Creator follow-up: stale 3 days, rebook 14, window 30 (AH/trybe.js:28).

All New.

**Tab 4. Sending (round 8's tab; two groups)**

*When (12 controls)*

| Setting | Default | Who | Today | Cite |
|---|---|---|---|---|
| Morning send time | 5am | Owner, Admin | Exists. It drives 8 jobs at once; keep it as the one default and let a person and a brand override (2b, 2c) | AH/morningcard.js:41 [Checked], :78-85; FE/index.html:12857-12870 |
| Team meeting day and time | Monday 8:00am | Owner, Admin | New. Nudges become "1 hour before" this, not hour === 7 | AH/callnudge.js:48, :55-56; AH/asana-brand.js:1060 |
| Monday pre-read is ready: day and time | Sunday 6:00pm (the mock) | Owner, Admin | New. Any hour, midnight included. If the week's data is not all in, the page says which source is still filling and rebuilds once it lands | LookE_Agenda.dc.html:109; AH/worker.js:3076 |
| Weekly report day | Monday | Owner, Admin | New | AH/worker.js:3555, 5212, 5283 |
| Monthly report day | The 1st | Owner | New. Calendar months only; a fiscal month is NOT offered (2e) | AH/worker.js:3554, 5213, 5284 |
| Send reports on their own after | 11am, or Never | Owner | New. Today it sends to clients at 11 with no person pressing Send | AH/worker.js:5278-5280 |
| Remind me about unsent updates at | Noon | Owner, Admin | New | AH/worker.js:6976-6978 |
| End of day roundup time | 4pm | Owner, Admin | Key, no screen (`fyiRoundupHour`) | AH/lane.js:33, 234-238 |
| Action reminder time | Same as morning | Owner, Admin | Key, no screen (`actionHour`), and its fallback is 7, not 5 | AH/actions.js:309 [Checked] |
| Stop morning posts after | Noon | Owner | New | AH/morningcard.js:45; AH/buyerlist.js:57; AH/morning.js:63 |
| Reviews approve themselves after | 24 hours, or Never | Owner | New. Today creative is approved with no person after 24 hours | AH/checkin.js:50, 779-783 |
| Check-in nudge after | 4 hours | Owner, Admin | New | AH/checkin.js:49, 743 |

*Where and who (9 controls)*

| Setting | Default | Who | Today | Cite |
|---|---|---|---|---|
| Channel: daily check-in | Asked at setup | Owner, Admin | Key exists (`checkinChannel`); screen [NV] | AH/checkin.js:31, 64 |
| Channel: buyer calls | Asked at setup | Owner, Admin | Exists, but you type a raw channel id | AH/buyerlist.js:49, 82; FE/buyer.js:919 |
| Channel: new business | Asked at setup | Owner | New. Two copies | AH/newclient.js:58; AH/worker.js:534 |
| Channel: outages | Asked at setup | Owner | New | AH/pulse.js:34 |
| Who gets: something broke (briefs, sync, access) | Owner | Owner | New. Always Cole today | AH/worker.js:570, 586, 609, 3312, 8275, 8336 |
| Who gets: client sends to approve | Owner, or the brand's account lead | Owner | New | AH/worker.js:6188-6189, 6282, 7000 |
| Who gets: new client setup steps | Owner | Owner | New | AH/worker.js:4005, 4043 |
| Who gets: meetings not finished | The meeting's host | Owner, Admin | New | AH/callnudge.js:65, 81-90 |
| Who gets: site reviews | Owner | Owner, Admin | New | AH/sitereview.js:53, 144-152 |

Every channel is picked by name from a list, never typed as an id.

**Tab 5. Client messages (new tab, 9 controls)**

| Setting | Default | Who | Today | Cite |
|---|---|---|---|---|
| Client messages are sent as | The owner | Owner | New. One Slack token today, so every client post is Cole. Each sender connects their own Slack | AH/worker.js:5981-5983, 6114-6125; FE/index.html:11935 |
| Email sender: name, address, title | Owner, agency name | Owner | New. Cole's Gmail and "Founder, Mobius Digital" today | AH/mail.js:15-20, 37, 42, 43 |
| Email signature and logo | Agency name, no logo | Owner | New | AH/mail.js:42-43; AH/contract.js:194 |
| Message templates (welcome, kickoff, invite, sign reminder, sign emails, Monday ask), each with preview and reset | Today's wording with the agency name filled in | Owner, Admin | New | AH/newclient.js:397, 985, 1059; AH/clients.js:146-162; AH/contract.js:172, 236, 246; AH/calendar.js:597 |
| Client update: which lines, in what order | Today's | Owner | New | AH/clientpost.js:1-36, 203 |
| Update styles (client update, War Room update, creator winners) | Today's | Owner | Key, no screen (`clientUpdateStyle`, `standingDmStyle`, `trybeWinnersStyle`) [NV: text search only] | AH/standing.js:485, 617; AH/trybe.js:1425 |
| Services agreement template: legal name, state, notice days, signer, text | None until one is uploaded | Owner only | New. Mobius Digital, LLC and Illinois law are typed in | AH/contract.js:66, 67, 91, 97, 142, 280 |
| Daily AI allowance per client login | $3 Studio, $2 questions | Owner | New | AH/brandguard.js:127-130 |
| Client invite link lasts | 30 days | Owner | New, Advanced | AH/clients.js:54 |

**Tab 6. Integrations (round 8's tab)**

| Setting | Default | Who | Today | Cite |
|---|---|---|---|---|
| Connect, one card per tool: Meta, Triple Whale, Asana, Slack, Stripe, Anthropic, Gemini, video downloader, Google | Not connected | Owner | New. Eleven keys are set by terminal on the server today | AH/integrations.js:68, 69, 83, 84, 87-89, 91, 93, 96, 109 |
| Connect: OpenAI, Canva, Atria, Frame, Discord, Klaviyo | Not connected | Owner | Exists | AH/integrations.js:90-101 |
| Meta Business id and Google Ads manager id | Read from the connection | Owner | New. Client instructions tell clients to share with these ids | AH/metaaccess.js:74; AH/connect.js:27; AH/integrations.js:74, 188, 215 |
| New client setup: Asana template, Drive template folder, booking link, invoice name | None; a step is skipped when empty | Owner, Admin | New | AH/newclient.js:52, 53, 56, 484 |
| Access email clients add to their accounts | Owner's email | Owner | New | AH/connect.js:27-55; AH/integrations.js:199 |

**Tab 7. Clients (round 8's tab).** One row per brand opening that brand's own settings. Two New switches replace name lists in code: "Paused" (AH/checkin.js:51 is a regex of eight brand names) and "Hide from team screens" (PW/hub.js:184, AH/calendar.js:43, AH/connect.js:180, AH/leaks.js:53, AH/assets.js:298, FE/v2.js:2895).

**Tab 8. Ask Locus (round 8's tab)**

| Setting | Default | Who | Today | Cite |
|---|---|---|---|---|
| About your agency (one text every prompt reads) | Blank, agency name filled in | Owner | New. The opening line and about 15 prompts name Mobius, its clients and its staff | AH/strategist.js:60, 242, 196, 318, 373; AH/worker.js:1167, 1175, 1186 |
| Instructions | Blank | Owner | Exists (`strategistInstructions`) | AH/strategist.js:242 |
| Ideas bot on or off | On | Owner | New. A deploy-time value today | AH/worker.js:6586, 7965 |

### 2b. Brand settings (round 8's 4 tabs)

**Goals.** Round 8 designed this screen (4 inputs, the rest worked out). This audit adds 6 controls:

| Setting | Default | Who | Today | Cite |
|---|---|---|---|---|
| Sale goal (dollars) | None; must be typed | Owner, account lead | New. A brand not in the code table gets no War Room row at all | PW/season.js:490-497 [Checked], :537 |
| Goal return for the sale | The brand's goal (2.5; Grunk 3.0) | Owner | New. Then delete the printed "2.50x" | PW/season.js:491-496; AH/standing.js:174; AH/standingdm.js:50, 81, 121; FE/desk.js:1140 |
| Break-even return | Worked out from margin, with an override | Owner | New | PW/season.js:486-496 [Checked] |
| Sale dates for this brand | The agency's sale calendar | Owner, account lead | Partly Exists (saved per brand, FE/desk.js:597); how far it reaches is [NV] | PW/season.js:17, 28-41, 494-496 |
| Meta daily spend limit, used only when Meta will not say | Blank | Owner, buyer | New | AH/standing.js:33, 113, 77-88 |
| Past buyers share of the sale budget | 10%, or off | Owner, buyer | New. Writes to Meta after every Locus budget change; the "Past buyers" name match is typed in too | AH/metawrite.js:1299-1304 |

Already there: goal ROAS and CPA, platform goals, the lead goal, ad calls "agency standard or exception" (PW/brand.js:87-95, 100, 129). *Advanced fold:* "Judge ads on the last N days" (7) and "Slow set window" (14) (PW/hub.js:339, 527-530), stock lines for ad calls 30, 90, 52 weeks, 20 units (AH/stock.js:67-74).

**Brand (10 controls)**

| Setting | Default | Who | Today | Cite |
|---|---|---|---|---|
| Brand name | From the store | Owner, Admin | Exists | n/a |
| Brand time zone | The store's zone | Owner, Admin | New as editable; shown read only today. Needs a warning that history stays in the old zone | FE/index.html:12067; AH/brands.js:29, 112 |
| Currency | From the ad account | Nobody; shown as a fact | Fixed (2e) | 88 `'USD'` literals, e.g. PW/hub.js:483 |
| Social posting times | Today's seven slots | Account lead | New | AH/socialpost.js:735-744 |
| Creator Discord: welcome time, weekly post days | 5pm; Mon, Fri | Account lead | New | AH/trybe.js:727, 831, 870-871 |
| Creator Discord questions | Shared set | Account lead | New. Typed per brand id | AH/trybe.js:741-780 |
| Creator VIP sales bar and inactivity days | One default; 60 days, warn at 53 | Account lead | New | AH/trybe.js:1152, 1153 |
| Creator mascot, colour, icon | Set per brand | Account lead | Exists. The right pattern | PW/discord.js:109, 305 |
| Swipe folder (Frame) | None | Account lead | New | PW/season.js:55-67 |
| Embedded login and outside creator app | Off | Locus only | New. Lucky is wired in by brand id and by the word "lucky" in a name | AH/brandguard.js:37, 99-108; AH/ideas.js:117, 883 |

**Integrations.** As round 8 section 7c. Nothing new from this audit.

**People and sending (11 controls)**

| Setting | Default | Who | Today | Cite |
|---|---|---|---|---|
| Brand people: strategist, buyer, editor, designer, Google, Amazon, email, account lead | Blank, shown as "nobody yet" | Owner, Admin | New. Three sources disagree, and a blank falls back to Ahsan on screen | AH/mywork.js:48; FE/callscreen.js:788-789; AH/checkin.js:42-45, 75-82; FE/calendar.js:636; FE/season.js:522, 692, 734 |
| Default editor and designer | Agency default from Team | Owner, Admin | New | AH/make.js:64, 89; AH/trybe.js:994, 1119, 1128 |
| Internal channel | Asked at setup | Owner, Admin | Exists | `slack_channel`; AH/worker.js:8333 |
| Client channel | Asked at setup | Owner, Admin | Exists. Risk: a blank one falls back to the internal channel [NV in code; from profit/CLAUDE.md] | `brief_channel` |
| Client update time (brand's own zone) | 7am | Owner, account lead | New. One Central hour for every brand today | AH/worker.js:8007-8036, 3541-3548 |
| Client daily: on or off; send on its own or hold for me | On; hold | Owner, account lead | Exists in part (round8/alerts.md, round 8 section 7a) | [NV here] |
| Weekly report day for this brand | Agency default | Owner, account lead | New | AH/worker.js:3555 |
| Client messages post as | The agency's sender | Owner | New | AH/worker.js:5981 |
| Launch days for this brand | Agency default | Buyer | New as a brand override | AH/buyerlist.js:106-109 |
| Client logins | None | Owner, Admin | Exists | AH/clients.js |
| Check spend at (Advanced) | 8am and 2pm brand time | Buyer | New | AH/worker.js:7040-7041 |

### 2c. My settings (each person, from the photo in the top right)

Round 10 designed Profile and Notifications. This audit confirms what the code needs and adds two controls.

| Setting | Default | Who | Today | Cite |
|---|---|---|---|---|
| Photo, name, short name | Slack photo, roster name | The person | New (round 10) | round10/people-tasks.md section 4 |
| My time zone | The browser's zone | The person | New. Everyone is Central today | AH/worker.js:3489 |
| Daily summary: on or off, time, days | On, 5am my time, weekdays | The person | New. Pinned to 5:00 to 5:59 Central, Mon to Fri; a missed tick means no DM that day. The people list is a key with no screen (`myworkDmPeople`) [NV] | AH/mywork.js:45, 235, 237 |
| Summary goes by: Slack, email, both | Slack | The person | New (round 10) | round10/people-tasks.md section 3 |
| Quiet hours | 7pm to 5am | The person | New (round 10) | same |
| What reaches me right away (the grid) | Round 10's defaults | The person | New (round 10) | same |
| My alert rules: check at | 8am, my time | The person who made the rule | Exists, but labelled Central only | AH/alerts.js:288-290; FE/askextra.js:260 |
| My scheduled questions: repeat on any weekday, at my time | As today | The person | Exists, limited to daily, weekdays, Monday, the 1st, in Central | AH/askschedule.js:176-178; FE/askextra.js:159 |
| My calendar blocks: which calendars | None | The person | New. Cole's email and three calendar ids are in code, so a second user cannot have it | AH/blocks.js:19-26, 43 |
| Sign-in email and Asana email | From the roster | The person; Owner can edit | New. Two teammates' personal Gmail addresses sit in source today | AH/actions.js:75-76; AH/newclient.js:111-112; AH/mywork.js:108 |
| Slack account | Looked up by email | Automatic | New as a visible line | AH/morningcard.js:127 (round 10) |

### 2d. Client settings (what a client login can change)

Short on purpose. A client is a guest in the agency's app.

| Setting | Default | Who | Today | Cite |
|---|---|---|---|---|
| Photo and name | From sign-in | The client | New (round 10) | round10/people-tasks.md section 4 |
| My time zone | Browser | The client | New | n/a |
| Notify me when: something needs my yes, the agency replied, a report was sent | All on, by email | The client | New (round 10) | round10/people-tasks.md section 4 |

Everything else about a client (their channel, update time, what the daily shows, who their account lead is, their AI allowance) is the agency's to set, in Brand settings > People and sending and Agency > Client messages. A client never sees goals, rules or the team roster (PW/brandguard.js:5-33 is the allowlist that keeps it so).

### 2e. What should STAY fixed, and why

An app people pay for has opinions. These are not settings. Each is shown as a plain fact line where it matters.

*Too dangerous to expose*
1. **Attribution for every call: Triple Whale, last platform click.** Cole's standing rule. Viewing pickers stay; the call rules never get a picker. (AH/worker.js:1547; PW/hub.js:371; about 40 SQL strings.)
2. **What counts as an order and a new customer.** Changing it restates every CAC and AOV. Show the rule as a sentence. Fix the gap instead: no creator sample-code exclusion was found, only the $0 filter. (AH/worker.js:1933-1947, 1954-1956.) [NV that none exists elsewhere.]
3. **Calendar months.** No fiscal month. Goals, pacing and retainers are all keyed by calendar month. (AH/worker.js:3554, 4512.)
4. **The cost data trust gate.** Under -5% margin is a bad day, over 10% bad days hides profit. (PW/worker.js:1596, 1614; AH/worker.js:2045, 2048.)
5. **Undo window (24 hours) and "resume refused after 14 days paused".** Safety rails on real ad accounts. (AH/metawrite.js:42, 280; AH/extwrite.js:19.)
6. **The client route allowlist.** Security is not a tick list. (PW/brandguard.js:5-33.)

*Never changes, or belongs to Locus, not the agency*
7. Worker web addresses. Outside webhooks (Stripe, Asana, Calendly, Shopify, Google Calendar) are registered against them. One config value per install, no screen. (AH/checkin.js:30, AH/launch.js:44, AH/standing.js:25.)
8. The Shopify app and the Google sign-in client. (FE/shopify.app.toml:12-22.)
9. Sync depths: re-pull 3 and 7 days nightly, first sync 90 days, 120 days of ad history, 400 days of orders. (AH/worker.js:110, 111, 7880, 1586, 1595.)
10. The nightly sync clock. (account-health/worker/wrangler.toml:17.) But move the Monday briefing off UTC into the hourly tick, because today "Monday" fires Sunday night Central. (AH/worker.js:7947.)
11. Staging switch, browser storage key names, user agents. (AH/worker.js:8150; FE/index.html:2564.)
12. Ledger and Supply links: hidden when not connected, not a setting. (AH/agency.js:43; FE/supply.js:32.)
13. Currency: read from the ad account and shown, never picked. Honest note: the dollar floors ($150, $300, $20, the lead band, the spend limits) do no conversion, so a non-dollar brand is not supported yet. (PW/hub.js:448, 483; AH/buyerlist.js:230.)

*A default nobody needs to touch*
14. Sort weights on the call list. (PW/hub.js:612, 624, 674.)
15. Evidence colours on a call. (PW/hub.js:571-577.)
16. The "$300 and no sale" flag when no goal is set. It becomes a "set a goal" prompt. (PW/hub.js:448.)
17. Report and page look-backs: smoke 30 days, leaks 90, customer value 90, fatigue 7 against 14, board Live 3 and Off 7 days. Tuned to each other. (AH/smoke.js:410; AH/leaks.js:246; AH/strategist.js:581; PW/hub.js:1532; AH/boardauto.js:34.)
18. The reminder repeat rule, days 0, 1, 3, 7: shown, not editable (round 10 agrees). (AH/morningcard.js:53.)
19. How the morning jobs wait on each other (card waits for the brief, minimum line for the card). (AH/morningcard.js:78-85.)
20. Sign-in lasts 30 days. (AH/worker.js:7211.)
21. The old per-ad verdict against the account average (0.8x and 1.4x): retire it, do not expose it. It is a third scale and cut rule that ignores the goal. (AH/worker.js:5684-5685.) [NV whether a screen still shows it.]

---

## 3. The top 15 to make adjustable first

Ranked by how often someone has needed the change, then by how embarrassing it is in a product people pay for. "Needed" comes from the team's own notes where I say so.

1. **Send times, starting with the Monday pre-read.** One "day and time" control per message (pre-read, morning message, client update, weekly report), any hour including midnight. Fix the two places that read hour 0 as "not set" (AH/morning.js:63, AH/actions.js:309), un-pin the 5am My work DM (AH/mywork.js:235), and make the picker show "not loaded" in place of a made-up 9 (FE/index.html:12865-12866). At midnight the page must say which data is still filling (AH/worker.js:3076). This is the thing Cole asked about.
2. **Time zones: agency, brand, person.** Central is typed into about 34 files (AH/worker.js:3489) and the brand zone is read only (FE/index.html:12067). Nobody outside Central can use Locus correctly, and a West Coast client gets a 5am Central post at 3am. Fix the "first brand's zone" reads at the same time (PW/hub.js:137, 200, 321, 727, 1472) or an editable zone creates wrong-day bugs.
3. **Who gets what.** Every "needs a person" post tags Cole (AH/lane.js:80; AH/worker.js:570, 586, 609, 3312, 6188, 7000, 8275). Five "who gets this" pickers plus four channel pickers by name (AH/checkin.js:31, AH/buyerlist.js:49, AH/newclient.js:58, AH/pulse.js:34). Today Cole being away stops client dailies.
4. **One team roster.** At least 13 typed lists across both workers and the front end (AH/actions.js:73-76, AH/checkin.js:32-45, FE/calls.js:23-24 and more), with two teammates' personal Gmail addresses in source (AH/actions.js:75-76). Adding or removing a person needs a deploy. Roles have already changed twice this month (Ahsan became the creative strategist; Hamza and Radhesh were added) [from the team notes].
5. **Who runs which brand.** Three sources disagree (AH/mywork.js:48, FE/callscreen.js:788-789, AH/checkin.js:75-82), blanks show as Ahsan (FE/calendar.js:636; FE/season.js:522, 692, 734), and Ice & Gold still sits under Noma although Fela runs it herself since Nov 20 [from the team notes].
6. **Each brand's sale goal, goal return and break-even.** A code table (PW/season.js:490-497), changed by a developer on Nov 22 and again on Nov 24 per its own comments. Move it to the Goals screen and delete the printed "KPI 2.50x" that grades Grunk on the wrong number (AH/standingdm.js:50, 81, 121; AH/standing.js:174; FE/desk.js:1140).
7. **One sale ladder, with its steps on a screen.** Two ladders today with different steps (PW/season.js:238-254 and :502-517). The code now reads 1.5x goal and at goal, on whole-store return; the written rule in the team notes and round 8 still says 1.4x and 1.2x on new-customer return. The rule changed three times in a month, which is the case for a setting.
8. **Sale dates and check-in times.** 2026 dates typed in two places that disagree (AH/standing.js:29, 32 against PW/season.js:485), and a stale comment (AH/worker.js:8021). Dates moved per brand this season (Yak and VetriPaws started Nov 23, PW/season.js:494-496). Next year needs a developer otherwise.
9. **Agency name, logo, colour, support email.** No setting exists for any of them. "Mobius Digital" is typed about 60 times in one file (FE/index.html:2303, 2395, 3011, 10712), the loader is a film of the Mobius logo (FE/mobius-loader.js:15-23), and clients are told to email one person (FE/index.html:2858, 2873).
10. **Who client messages come from.** One Slack token, so every client post is Cole (AH/worker.js:5981-5983), email goes from Cole's Gmail with his title (AH/mail.js:15-20, 42, 43), and only the author can edit a sent daily (AH/worker.js:6365). The one existing control has two choices and one path ignores it (AH/standing.js:517).
11. **Owner and a second admin.** Cole is the owner in about 25 files by email and 9 or 10 by Slack id (AH/agency.js:42, AH/alerts.js:62-63, AH/metawrite.js:39, AH/worker.js:533), and some ignore the override. With three fixed roles (PW/brandguard.js:5-33), money pages, client invites and client sends cannot be handed to anyone.
12. **The meeting and the report days.** "Before the 8:00 team call" is typed text (AH/callnudge.js:55-56); Monday and the 1st are assumed in more than 15 places (AH/worker.js:3554-3555, 5212-5213). Add "Team meeting day and time" and "Weekly report day". Several nudges fire only on one exact hour, so one missed tick loses the week's message (AH/callnudge.js:48, AH/asana-brand.js:1060, AH/standing.js:270-271).
13. **Things that act without a person.** Reports send themselves to clients at 11am (AH/worker.js:5278-5280) and reviews approve creative after 24 hours (AH/checkin.js:50, 779-783). Both need an hour and a "Never". A paying agency will want to choose this on day one.
14. **Budget rails per brand.** Meta daily spend limits (AH/standing.js:33), the Past buyers share (AH/metawrite.js:1299-1304), the largest budget change in one step (six copies: AH/metawrite.js:43, AH/googlewrite.js:116, AH/tiktokwrite.js:83) and the lead cost band (PW/brand.js:100; AH/morningcard.js:55 ignores the brand's own). The Past buyers caps were changed by hand at least four times in November [from the team notes].
15. **Message wording and the three "style" switches.** Welcome, kickoff, invite and Monday ask are fixed text with the agency's name in it (AH/newclient.js:397, 985; AH/clients.js:146-162; AH/calendar.js:597). Three style settings already exist with no screen (AH/standing.js:485, 617; AH/trybe.js:1425), and so do `actionHour` and `fyiRoundupHour` (AH/actions.js:309; AH/lane.js:234-238). Cheapest wins on the list: the settings exist, they only need a screen.

Not in the 15 on purpose: the ad call guards (Advanced, rarely touched), integrations connect screens (the biggest job, needed only for a second agency, see section 4), and the agreement template (same).

---

## 4. What a second agency would have to change today

### The honest list

Today a second agency cannot use Locus without a developer changing code and redeploying both workers. In order of how hard it stops them:

1. **They cannot sign in as team.** "Team" means an email ending `go-mobius-digital.com`, in about 10 places (PW/worker.js:103, 129; AH/worker.js:7210, 7242; AH/brandguard.js:35; AH/clients.js:25; FE/calls.js:264; FE/clients.js:132).
2. **They cannot be the owner.** Cole's email is a constant in about 25 files and his Slack id in 9 or 10 (AH/agency.js:42; AH/alerts.js:62-63; AH/metawrite.js:39; AH/worker.js:533, 8764).
3. **They cannot connect their own tools.** Eleven core keys (Meta, Triple Whale, Asana, three Slack secrets, Stripe, Anthropic, Gemini, the video downloader, Google) are one set of server secrets (AH/integrations.js:68-109). One install is one agency. There is no per-agency storage of anything: settings keys are global [NV: inferred from the settings reads, the tables were not read].
4. **Their clients would be sent Mobius's contract and email.** Mobius Digital, LLC, Illinois law, Cole as signer (AH/contract.js:66, 67, 91, 97, 142, 280); email from Cole's Gmail with his signature (AH/mail.js:15-20); welcome and kickoff text naming Mobius and Cole (AH/newclient.js:397, 985).
5. **Every link points at Mobius's address.** `locus.go-mobius-digital.com` is typed into about 30 worker files (AH/actions.js:37, AH/worker.js:123, PW/worker.js:26) and the two worker addresses into about 60 more places.
6. **Clients would be told to share their ad accounts with Mobius.** Meta Business id and Google Ads manager id are constants (AH/metaaccess.js:74; AH/connect.js:27; AH/integrations.js:74, 188, 215).
7. **The screens say Mobius.** Name, logo, colour, loader film, "Prepared by Mobius Digital", "The Mobius team", the installed app name (FE/index.html:2303, 3011, 10712; FE/manifest.webmanifest; FE/desk.js:442, 450; AH/prodwork.js:719).
8. **Their team does not exist.** Seven Mobius people are typed in at least 13 places, with roles and brands (AH/actions.js:73-76; AH/mywork.js:48-49; AH/checkin.js:32-45).
9. **Ask Locus would talk about Mobius's clients.** "You are Locus, the strategist for Mobius Digital", and a default brief naming Dartee, Grunk, Lucky, Ahsan and Noma (AH/strategist.js:60, 242, 196, 318, 373).
10. **Their brands would be missing or mishandled.** No sale row without the code table (PW/season.js:537); spend limits by Mobius brand id (AH/standing.js:33); a brand with "lucky" in its name trips Lucky's special path (AH/ideas.js:117, 883); eight Mobius brand names are "paused" by regex (AH/checkin.js:51).
11. **Everything runs on Central time, Monday weeks and an 8:00 Monday call** (section 1, line 3).
12. **New client setup uses Mobius's templates.** Asana template, Drive folder, Calendly link, the Stripe product "Mobius Digital retainer", the Asana workspace found by the word "mobius" (AH/newclient.js:52, 53, 56, 103, 484).
13. **Dollars only** in practice (section 2e, item 13).

### The smallest set that makes Locus sellable

Seven pieces of work. The first three are the wall; the rest is polish a buyer sees in the first hour.

1. **An agency record.** One row holding name, owner, team domains, time zone, logo, colour, support email, app address. Every constant in items 1, 2, 5 and 7 above reads from it. This is one lookup used everywhere, not 90 edits of meaning. (Agency tab, 2a.)
2. **Settings and keys stored per agency.** Every settings key and every connection belongs to an agency, with connect screens for the eleven server-only keys (AH/integrations.js:68-109). This is the largest job and the one that decides "one install per customer" against "one app, many agencies". Selling installs first is the cheap route: it needs piece 1 and a setup checklist, not this piece.
3. **One roster and brand people.** (Team tab and Brand > People and sending.) Removes items 8 and part of 9.
4. **Client-facing identity.** Sender, signature, templates, agreement upload. A step is skipped when its template is empty, so a new agency is never sending Mobius's contract. (Client messages tab.)
5. **Time.** Agency zone, brand zone, person zone, meeting day, send times. (Top 15, numbers 1, 2, 12.)
6. **Brand money facts out of code.** Sale goal, goal return, break-even, spend limit, Past buyers share, on the Goals screen. Remove brand ids and brand names from code paths (PW/season.js:490-497; AH/standing.js:33; AH/checkin.js:51; AH/trybe.js:741-780, 1152).
7. **"About your agency" for Ask Locus**, generated from the agency record and the roster.

What a buyer does NOT need on day one: the Advanced folds, per-message layout editing, fiscal months, other currencies, roles beyond Owner, Admin, Team and Client.

---

## 5. Not verified

- **The pre-read itself.** No pre-read send was found in the current code. It is being built in `profit/v5`, which was not opened. The "Sunday 6:00pm" default is from a mock, not code.
- **Live values.** Nothing was read from the live app or the database. Every "today" is what the code says, not what is saved in settings.
- **The counts in section 1** (100, 15, 9, 55, 20) are my tally of the four readers' lists after removing overlaps. They are approximate.
- **"Key, no screen" items** (`actionHour`, `fyiRoundupHour`, `myworkDmPeople`, `metaTeam`, the three style keys, `slackOwnerId`) rest on text searches that found a read and no writer. A screen in `profit/v5` or a route not searched could exist.
- **`allowedEmails`, `userBrands` and `checkinChannel`:** the keys exist; whether a screen writes them was not checked.
- **Which owner constants ignore `OWNER_EMAIL`:** not checked file by file.
- **The front-end roster search** was cut at 70 lines, so more typed lists may exist.
- **Client channel fallback** (a blank client channel posting into the internal one): from `profit/CLAUDE.md`, not re-read in code.
- **How far a brand's saved sale dates reach** (FE/desk.js:597): not traced.
- **Midnight retries:** the scheduler comment says later ticks retry when Triple Whale is not in (AH/worker.js:7992-7998); that path was not traced.
- **The sample-code order exclusion:** only the $0 filter was found (AH/worker.js:1954-1956). It may exist somewhere not searched.
- **The old per-ad verdict** (AH/worker.js:5684-5685): not checked whether any current screen shows it.
- **Per-agency storage:** that settings are global is inferred from how the keys are read; the tables were not opened.
- **Not opened at all:** the Supply worker and `profit/supply.js`, `AH/knowledge.js`, `AH/routes.js`, `vendor/`, the `/logo/` and `/brand/` folders, pages hosted on `tools.go-mobius-digital.com`, the report page's section order (FE/index.html around 9845 and 10407), and the Overview and pace colour thresholds in `FE/v2.js` and `FE/v4.js`.
- **Customers page lines** (LTV:CAC 3x and 1.5x) and Plan "achievable 1.05 / stretch 1.25": documented in `profit/CLAUDE.md`, code lines not found.
- **Lines I re-read myself today:** PW/season.js:484-517, AH/morning.js:63, AH/actions.js:309, AH/morningcard.js:41, AH/worker.js:10430-10436. Everything else is cited from the four readers.
- **"From the team notes"** in section 3 means Cole's memory notes (media-buying-call, bfcm-meta-structure), not code.
