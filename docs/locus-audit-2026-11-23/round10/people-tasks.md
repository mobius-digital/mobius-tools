# Round 10: people, tasks and notifications

Written Tue 2026-11-24. Read only: nothing was changed anywhere except this file.

Marks: **[V: source]** = checked today in code or a file. **[NV]** = not verified. "My pick" = a call Cole has not said yes to. Code paths are relative to the repo root.

Read for this: `round8/alerts.md`, `round8/gameplan.md`, `round6/agency-needs.md`, the top of `today-mywork.md`, the SettingsAlerts mock (as a picture), and in code: `account-health/worker/src/mywork.js`, `actions.js`, `checkin.js`, `prodwork.js`, `prefs.js`, `morning.js`, `mail.js`, `profit/mywork.js`, `profit/tasks.js`, `profit/sw.js`, `profit/manifest.webmanifest`, `profit/index.html` (head and service worker lines).

---

## Cole's questions, answered plainly

### 1. Pictures and profiles: can everyone upload a picture and have their own profile?

**Today: half of it exists, hidden.**
- Locus already saves a photo for each person. It takes the Google sign-in picture, and falls back to the Slack photo, looked up once a week **[V: prodwork.js:95-125]**.
- That photo is drawn in one place only, the Production card sheet **[V: profit/prodsheet.js:247, the only caller of /api/production/photos]**. The Tasks page draws a coloured circle with a letter, not a photo **[V: profit/tasks.js:8, :28]**.
- Nobody can upload a picture. There is no upload route **[V: grep for avatar, photo, profile in both folders]**.
- "Settings > Your profile" exists, but it holds one switch (the morning Slack line) and a sign out **[V: profit/hero.js:112-128, prefs.js:2-7]**. No name, role, time zone or hours.
- The team list is typed in six places that can drift: two rosters, the check-in people, the "who runs which brand" map, and two role maps **[V: actions.js:73, newclient.js:109, checkin.js:32 and :42, mywork.js:48-49, tasks.js:27]**.

**We will build:** one profile per person (team and clients). Photo comes from Slack by default, upload to change. The photo shows on every comment, task row, production card, bell row and meeting screen. One people table replaces the six lists.

### 2. Does each person have their own section for what they need to do?

**Today: yes, it is called My work, and it is the right idea with the wrong contents.**
- My work merges four sources per person: Locus tasks, Production cards assigned to them, Slack messages that tag them, and their lines from the Monday call. It sorts them Late / Today / This week **[V: mywork.js:6-18]**.
- Cole can open anyone's list. A teammate sees only their own **[V: mywork.js:100-112]**.
- The Nov 23 audit's verdict: "My work is mostly Slack mention noise" **[V: today-mywork.md:6]**. Every tag in a week counts as a job.
- Ticking a card off My work does not move the card. The list says done, the board says not done **[V: mywork.js:23-24, "ticked off here"]**. That is exactly "a task list that doesn't make sense".
- It does not include: creator videos waiting for review, ad calls, client requests and replies, notes waiting to be confirmed, or things the person is waiting on from someone else **[V: mywork.js:6-18 lists only the four sources]**.
- The morning DM goes to Noma and Ahsan only **[V: mywork.js:45]**. Radhesh and Hamza get nothing daily **[V: checkin.js:42-45, week only]**.

**We will build:** "My day". One list, three groups, every row has a reason and one button. Design in section 1 below.

### 3. Will it have good notifications, on phone and on desktop?

**Today: Slack only, and aimed at channels, not people.**
- About 20 Locus posts a day land in team channels with zero human replies in a week **[V: round8/alerts.md:8]**.
- There is a small count badge in the top bar that opens a stack of ad nudges (cut, scale, fix) **[V: today-mywork.md:53, profit/nudge.js]**. It is not a notification centre: no client replies, no assignments, no history.
- There is no push notification of any kind **[V: round8/alerts.md C4; grep for PushManager and Notification.requestPermission finds nothing]**.
- Locus is already an installable phone app: it has a manifest, home screen icons and a service worker **[V: profit/index.html:14-21 and :3212, profit/manifest.webmanifest, profit/sw.js]**. The service worker only does the offline shell. It has no push code **[V: profit/sw.js, 53 lines, install / activate / fetch only]**.

**We will build:** a bell in the header on every screen (desktop and phone), Slack DMs to the person, and phone push for people who add Locus to their home screen. Design in sections 2 and 3.

### 4. How do we know when we need to do something at a certain time?

**Today: by date only, and only in Slack.**
- Tasks and cards have a due date. Reminders post at 7am to a channel **[V: round8/alerts.md B15]**. Calendar reminders post "goes live tomorrow" **[V: round8/alerts.md B28]**.
- Timed jobs like "Bonk Black Friday to $1,500 Thursday 6pm" or "switch on Cyber Monday ads Nov 30 12:00am" live in a memory note and Claude scheduled tasks, not in Locus **[V: memory media-buying-call, entries 11-17 and 11-20]**.
- Locus's clock ticks once an hour, and the Cloudflare account is at its limit of timers **[V: profit/CLAUDE.md "No cron", account-health/CLAUDE.md hourly tick]**.

**We will build:** a task can carry a time, not only a day. A timed row sends a reminder on the hour before it is due (so 5pm for a 6pm job), through the channels the person picked. Reminders are accurate to the hour, not the minute, until a new timer is added. That is good enough for every timed job in the notes.

### 5. Can each person choose email or Slack in their settings?

**Today: no.** The only personal setting is on or off for the morning Slack line **[V: prefs.js:2-7]**.
- Slack DM to one person works today and is used by five features **[V: mywork.js:32, morning.js:40, checkin.js nudge, alerts.js:332, actions.js:363]**.
- Email works today but only as Cole: every email goes from Cole's Gmail with his signature, and it is used for client mail (welcome, agreement, invites) **[V: mail.js:1-49; sendMail callers in clients.js, contract.js, newclient.js]**. A team notification from that sender would look like a personal email from Cole.
- Noma and Ravo are on personal Gmail addresses **[V: actions.js:75-76]**. Radhesh and Hamza have no email on file **[V: actions.js:76]**.

**We will build:** per person, per kind of thing, four ticks: Locus bell, Slack DM, email, phone push. Slack is the default, as Cole said. Email is built second and is off by default. Both at once is allowed.

---

## How the best tools do a personal task home

From what I know of these tools, not fetched today **[NV]**.

| Tool | What it does | What we take | What we avoid |
|---|---|---|---|
| **Things 3**, Today | One short list for today. Tomorrow's items appear on their day by themselves. A separate "This Evening" block | Today is short and fills itself. You never file things by hand | Manual sorting. Nobody on the team will groom a list |
| **Asana**, My tasks | Sections: Recently assigned, Do today, Do next week, Do later. Rules move a task up as its date nears | Three time groups, and rows promote themselves by date | "Recently assigned" as a pile to triage. A triage step is homework |
| **Linear**, My issues and Inbox | Two things kept apart. My issues = work assigned to me. Inbox = news about work (a comment, a status change), with snooze and done | Keep "what I must do" (My day) apart from "what happened" (the bell). Snooze to a date | Showing every subscribed change. That is how an inbox dies |
| **Height**, My tasks | One list across every project, each row carries its project chip | The brand chip on every row, one list across brands | Custom fields per list |
| **Notion**, Home | "My tasks" block plus upcoming meetings, reads from any database | Rows come from the real records. The list owns nothing | Widgets the user arranges. One strong default instead |

**The five rules that make a task list useful and not clunky** (my pick, applied in section 1):

1. **Every row says why it is yours.** "Assigned to you", "You own Grunk", "You said it on Monday's call". A row with no reason does not appear.
2. **One button per row, and the button does the job.** Approve, Reply, Open the 12 videos, Send. Not "Open task".
3. **A row leaves when the real thing is done, from anywhere.** Approve in Slack and the row is gone in Locus. Nothing is ever ticked "done on my list only".
4. **Short on purpose.** Today shows at most 7 rows. More fold under "4 more". Late rows do not get their own red section: they sit in Today with "3 days late" on the date.
5. **Waiting on someone else is its own group.** Half of an agency day is chasing. Today that half is invisible.

---

## What web push needs

From what I know of the platforms, not tested on a device today **[NV]**.

| Where | What it needs | What that means for us |
|---|---|---|
| **iPhone and iPad** | iOS 16.4 or later. Locus must be added to the home screen first (Share > Add to Home Screen). Push does not work in a Safari tab. The permission box may only open after a tap. The app must have a manifest with standalone display and a service worker | The manifest and standalone display are already there **[V: manifest.webmanifest:8]**. We add a "Turn on notifications on this phone" button in Profile that only shows when Locus is opened from the home screen, and a 3 step "add to home screen" card when it is not |
| **Android** | Chrome. Works in the browser, better installed | Same button |
| **Desktop** | Chrome, Edge, Firefox: works while the browser is running. Safari on Mac (macOS 13 or later): works without installing | Same button, labelled "on this computer". Slack already covers desktop well, so this is optional |
| **Server** | A key pair (VAPID), one saved subscription per device, and a signed, encrypted request per push. Cloudflare Workers can do this with built-in crypto, no new service | New: a table of devices, two routes (add, remove), a push handler and a click handler in `sw.js`, and a sender. Each push is one outbound call, so it counts against the worker's call budget **[V: account-health/CLAUDE.md, subrequest budget]** |

Limits to say out loud: a push shows a title, one line and opens a page. It has no buttons we can rely on across iPhone and Android **[NV]**. So a push says "Bonk: approve $1,500 for 6pm" and a tap opens that row in My day, where the button is. A phone that has not opened Locus for weeks may stop getting pushes **[NV]**. Slack on the phone stays the safety net.

---

## The design

### 1. My day (one page per person)

Menu: top of the rail for the team, above Home. Replaces "My work" and the "Tasks, team only" link as the first thing a teammate sees. Tasks stays as the whole team's board. Clients do not get My day in this build: their list is Requests (my pick).

**Page head:** photo, "Good morning, Ahsan." and one sentence: "4 things need you today. 1 client is waiting." Right side: "+ Task" and, for Cole only, a person switcher with photos (Cole, Ahsan, Noma, Ravo, William, Radhesh, Hamza).

**One list, three groups:**

| Group | What goes in | Order inside |
|---|---|---|
| **Needs you today** | Due today or late, a client waiting on you, something only you can approve, something another person is blocked on | Client waiting, then blocking someone, then timed today (by time), then due today, then late (oldest first) |
| **This week** | Due later this week (through Sunday), grouped by day | By day, then brand |
| **Waiting on someone else** | Things you asked for or own that sit with a client or a teammate | Oldest first. Shows who and how many days |

**Every row, left to right:**

| Part | Rule |
|---|---|
| What | A verb first, 10 words or fewer. "Review 12 creator videos" |
| Brand | A chip with the brand colour. "Agency" for things with no brand |
| Why it is yours | One of seven fixed phrases (below), in grey |
| Due | "Today", "Today 6pm", "Thu", or red "3 days late" |
| The button | One, named for the job. A "..." beside it holds Snooze to a date, Not mine (hands it back to the brand owner), Open in Slack |
| Photo | In Waiting on someone else: the photo of who it sits with. On rows from a person (a comment, a request): the photo of who asked |

**The seven "why it is yours" phrases:** Assigned to you. You own this brand. You said it on Monday's call. Client asked. Only you can approve. Your card was sent back. Tagged you with a question.

**Where rows come from:**

| Source | Row it makes | Button | Real today? |
|---|---|---|---|
| Production cards assigned to the person, in Brief / Making / Review / Ready | "Make 412 BF stills" | Open card | Yes, in My work **[V: mywork.js:8-9]** |
| A card sent back with notes | "Fix 412: change the date line" | Open notes | Sent-back DM exists in the round 8 design; row is new |
| Reviews waiting: creator videos, team review of a card | "Review 12 creator videos" | Open the 12 videos | Counted in the Slack CREATORS card **[V: alerts.md B2]**; not in My work |
| Ad calls (Suggestions) for the buyer's brands | "3 ad calls waiting" (one row per brand, never one per ad) | Open calls | Exists as the nudge badge **[V: today-mywork.md:53]**; not in My work |
| Meeting promises: Monday plan lines voted Yes or Changes, and tasks made from calls | "Brief the Lucky evergreen statics" | Open brief / Done | Yes **[V: mywork.js:13-15, actions.js sources]** |
| Notes to confirm after a call | "Confirm the notes from 8 calls" | Confirm notes | In Slack only **[V: alerts.md B7]** |
| Client requests and replies | "Reply to Nick about the hoodie" | Reply | Posts to a channel today **[V: alerts.md B30]**; not in My work |
| Things a client owes | In Waiting: "New B-roll from Jett's video, 22 days" | Nudge | A daily card line today **[V: alerts.md:17]** |
| Locus tasks owned by the person | The task title | Done | Yes **[V: mywork.js:7]** |
| Slack tags | Only a tag that asks a question and has no reply from the person. At most 3, last in Today | Reply in Slack | Today every tag counts **[V: mywork.js:10-12]**. The filter is new |
| Timed jobs (a budget at 6pm, ads on at midnight) | "Raise Bonk Black Friday to $1,500" with "Today 6pm" | Approve | New. Lives in notes today |
| The daily check-in | Last line of the page: "Post my plan" / "I'm out today" | Post my plan | Yes, in Slack **[V: alerts.md B10]** |

**Under the list, folded:** "Done today" (what left the list, with who did it), and the Brainstorm pad and Saved ideas the strategists asked for on Nov 9 **[V: mywork.js:1-4]**. They stay, one click down, out of the way of the list.

**What the list never has:** priority flags, custom fields, a "recently assigned" pile, more than one button per row, a leak line with an estimated dollar figure (the round 8 rule), or a row with no reason.

**Empty state:** "Nothing needs you today, Ravo." Then This week.

### 2. The bell

In the header on every screen, desktop and phone. The number counts **Needs you** only. Opens a panel on desktop, a sheet from the bottom on a phone. Three tabs, as round 8 set out **[V: alerts.md:172-179]**:

| Tab | What is in it | Row |
|---|---|---|
| **Needs you** | The same rows as My day > Needs you today, plus anything new since you last looked, newest on top | Photo of who it came from, what, brand chip, age ("12 min"), the same one button |
| **Watching** | Alerts, nothing to press: spend well below normal, a ROAS streak, a connection failing, stock low, an outage | Coloured dot, brand chip, one line with the number, age. "Open" only |
| **Done today** | Receipts: daily sent, notes confirmed, what Locus finished for you, what a teammate finished that you were waiting on | Grey tick, one line, time |

One truth: a row is the same record in My day, in the bell, in the Slack DM and in a push. Press the button in any of them and it leaves all of them. This is already the rule for brief cards **[V: account-health/CLAUDE.md, "The D1 row is the truth; the Slack card is a VIEW of it"]**.

Difference between the two, in one line: **My day is the plan for the day. The bell is what just changed.**

### 3. Notification settings (per person)

Where: Profile > Notifications. Cole also sees everyone in Agency settings > Sending and notifications (the SettingsAlerts mock, "Each person chooses" table), where "Edit" opens this same screen for that person.

**A grid: one row per kind of thing, four ticks.**

| Kind of thing | Example | Locus bell | Slack DM | Email | Phone push |
|---|---|---|---|---|---|
| Needs my yes | "Approve Bonk $1,500 for 6pm" | Always | On | Off | On |
| Assigned to me | "William sent you 412 for review" | Always | On | Off | Off |
| Due at a time today | "5pm: Bonk budget goes up at 6pm" | Always | On | Off | On |
| Client replied or is waiting | "Nick replied on the hoodie" | Always | On | Off | On |
| My card was sent back | "412: change the date line" | Always | On | Off | Off |
| Someone I was waiting on finished | "Floyd sent the BF photos" | Always | On | Off | Off |
| Mentioned in a comment | "@Ravo can you recut Jett-2" | Always | On | Off | Off |
| Outage or zero spend on a live brand | "Shopify checkout is down" | Always | On | Off | On |

The bell column is always on and greyed: it is the record. The defaults follow Cole's words: Slack first. Phone push ticks are greyed with "Turn on on this phone" until that device is added. Email ticks are greyed with "Coming after Slack" until the sender is decided.

**Under the grid:**

| Setting | Choices | Default |
|---|---|---|
| Daily summary | On / off | On |
| Summary time | Hour, in my time zone | 5:00am |
| Summary days | Weekdays / every day | Weekdays (Cole: every day in sale weeks) |
| Summary goes by | Slack DM / email / both | Slack DM |
| Quiet hours | From, to | 7:00pm to 5:00am |
| Weekends | Quiet / as weekdays | Quiet |
| What may break quiet hours | Nothing / outages only / outages and client waiting | Outages only |
| Repeat rule (fixed, shown not editable) | A thing reminds on its due day, then +1, +3, +7, then goes quiet and stays in the bell | The Nov 20 rule **[V: alerts.md:116]** |
| My devices | List: "iPhone, added Nov 24", "Chrome on this computer". Remove. "Send a test" | None |
| Slack | "Linked as @Ahsan Abidi" or "Not found in Slack: link" | From the people list |

What a held message does: during quiet hours it waits and arrives as part of the next summary, not as a burst at 5:01am.

The daily summary is the top of My day at that hour: line 1 is the one job that matters most, then at most 5 lines with buttons **[V: alerts.md:110-118]**.

### 4. Profile

Where: the photo in the top right opens it. Three tabs: Profile, Notifications, Sign-in.

| Field | Who can change it | Where it comes from | Used for |
|---|---|---|---|
| Photo | The person | Slack photo by default. Upload to change. "Use my Slack photo" puts it back | Comments, task rows, production cards, bell rows, the person switcher, meeting screens |
| Name and short name | The person | Roster | Everywhere. Short name is what teammates see ("Ravo") |
| Role | Cole | Roster | "Why it is yours", the meeting screens |
| Brands | Cole | The who-runs-which-brand map | Which rows and summaries reach them. A tick list, with the role per brand (strategist, buyer, editor, designer) |
| Time zone | The person | Browser on first sign in | Summary time, quiet hours, "due 6pm" shown in their time |
| Working hours | The person | 9 to 5 in their zone | Quiet hours default. Shown to teammates as "Ravo is off until 8am" |
| Out today / out until | The person | The check-in's "I'm out today" | Rows show "Ravo is out until Thu" in Waiting. Summaries pause |
| Slack | Auto | Looked up by email, or by first name for people with no email on file **[V: morningcard.js:127]** | DMs and the default photo |
| Email | The person | Sign-in | Email notifications |

**Photo order** (my pick): an uploaded photo wins, then Slack, then the Google sign-in picture, then a coloured circle with initials. Today it is Google first, then Slack **[V: prodwork.js:104-113]**. Slack first is right because Noma and Ravo sign in with personal Gmail accounts, so their Google picture is a personal one.

**Upload:** square crop in the browser, saved at 256px. Stored in the bucket Locus already uses for covers, shrunk the same way **[V: account-health/CLAUDE.md, covers in R2 through the Images binding]**.

**Where photos show:**

| Place | Today | After |
|---|---|---|
| Production card: assignee, each comment and note | Photo on the card sheet **[V: prodsheet.js:247]** | Same, plus on the board card |
| Tasks rows | Coloured initial **[V: tasks.js:28]** | Photo, initial as fallback |
| My day and the bell | n/a | Who asked, who it waits on |
| Team meeting: Scoreboard, Promises, Brand: decide, Pipeline | Names as text **[NV: mocks not opened today]** | Photo beside each promise and each owner. "Said last week" reads as a face and a line |
| Client meeting | Names | Photo of the Mobius people on the client's brand |
| Requests thread | Names | Photo on each message, both sides |
| Client review link (no login) | The team shows as "Mobius" **[V: prodwork.js:719]** | Unchanged. A public link does not show staff faces (my pick) |

**Clients:** a client login gets the same Profile with photo, name and Notifications (three kinds only: needs my yes, Mobius replied, a report was sent). No Slack link for a client: their channels are bell and email.

### 5. Real today against new

| Thing | Real today | New |
|---|---|---|
| A photo per person | Google picture saved at sign in, Slack fallback weekly **[V: prodwork.js:95-125]** | Upload, Slack first, shown everywhere |
| A profile screen | One switch **[V: hero.js:112-128]** | Name, role, brands, time zone, hours, out, devices |
| One list of people | Six lists in code **[V: see answer 1]** | One people table every feature reads |
| A personal list | My work: tasks, cards, Slack tags, Monday lines **[V: mywork.js:6-18]** | My day: adds reviews, ad calls, client asks, notes to confirm, timed jobs, Waiting on someone else, a reason and a button per row |
| Done means done | A card ticked on My work stays on the board **[V: mywork.js:23-24]** | A row leaves only when the real thing is done |
| A morning DM per person | Noma and Ahsan **[V: mywork.js:45]** | Everyone, at their hour, in their time zone |
| Slack DM to one person | Works **[V: five callers]** | Used for every kind, per the grid |
| A bell | A nudge badge for ad moves **[V: today-mywork.md:53]** | Needs you, Watching, Done today |
| Per-person settings | Morning line on or off **[V: prefs.js]** | The grid, quiet hours, summary time |
| Time zones | Everything runs on Central **[V: mywork.js:63, account-health/CLAUDE.md]** | Each person's own |
| Timed reminders | Dates only, to channels **[V: alerts.md B15]** | A time on a task, a reminder on the hour before |
| Email to the team | Only as Cole with his signature, client mail **[V: mail.js]** | A plain system email. Needs a sender decision |
| Installable phone app | Yes: manifest, icons, service worker **[V: index.html:14-21, :3212]** | Unchanged |
| Phone push | None **[V: sw.js; alerts.md C4]** | Push handler, device list, sender |
| Comments on cards | One table with author name and email, @Name sends a Slack DM **[V: prodwork.js:15-17, :67]** | Photo on each, and @mention follows the grid |

---

## Build order (fits the game plan's stages)

| Step | What | Touches live worker files? | When |
|---|---|---|---|
| A | Profile screen and My day page, drawn on today's `/api/mywork`, `/api/me/prefs` and `/api/production/photos`. Shows what today's data allows and says what is coming | No (new front end files only) | With stage 3 |
| B | New routes in new files: people table, photo upload, extended settings, the My day feed that adds reviews, calls, client asks, waiting | New files only | With stage 4 |
| C | The notification row (one table), the bell, the per-person DM for everyone, channel cards off brand by brand | Yes: `mywork.js`, `morningcard.js`, `lane.js`, `requests.js` | Stage 8, after Dec 1 **[V: gameplan.md:215]** |
| D | Phone push: `sw.js` push and click handlers, device table, sender | Yes: `profit/sw.js` and one worker file | After C. Test on Cole's iPhone first |
| E | Email as a channel | One new sender beside `mail.js` | After D, once the sender is picked |

Sizes are not estimated **[NV]**.

---

## Needs Cole

1. **Email sender.** Notification email from "Locus <cole@go-mobius-digital.com>" with no signature (works today with the access we have), or a new address like locus@ (needs a mailbox or alias set up) **[NV: whether an alias works with the current Google access]**.
2. **Clients get profiles with photos:** yes or no. My pick: yes, with the three client kinds of notification.
3. **Team faces on public review links:** my pick is no, keep "Mobius".
4. **Radhesh and Hamza:** My day and the bell need a Locus login. Radhesh's login is already an open question **[V: gameplan.md:248]**. Until then they get the Slack DM summary only. Hamza is a Slack Connect guest and can be DMed **[V: checkin.js:44]**.
5. **Each person's time zone and hours.** Not on file anywhere. The Profile sample below uses placeholders.

---

## Screen content for the mocks

Sample data uses the real team and real open items from the notes and round 8. Lines marked (example) are plausible but not read from live data today. Date on screen: Tue Nov 24.

### Screen: MyDay (desktop, signed in as Ahsan)

**Head:** photo, "Good morning, Ahsan." / "4 things need you today. 1 client is waiting." Right: "+ Task". Chips: All brands · Grunk Dolfer · Lucky Golf · VetriPaws.

**Needs you today · 4**

| What | Brand | Why it is yours | Due | Button |
|---|---|---|---|---|
| Reply to Nick about the hoodie in Black Friday ads (example) | Grunk Dolfer | Client asked · 9:12am | Today | Reply |
| Review 12 creator videos | Grunk Dolfer | You own this brand · waiting 2 days or more | Today | Open the 12 videos |
| Write this week's plan for Lucky (example) | Lucky Golf | You own this brand · no plan posted yet | 1 day late (red) | Write plan |
| Brief the evergreen statics rebuild (example) | Lucky Golf | You said it on Monday's call | Today | Open brief |

**This week · 3**

| What | Brand | Why it is yours | Due | Button |
|---|---|---|---|---|
| Send Ravo the Jett-2 recut brief | Lucky Golf | Assigned to you by Cole | Wed | Open brief |
| Brief 4 Black Wedge stills for William | Lucky Golf | Assigned to you by Cole | Thu | Open brief |
| Plan December gifting angles (example) | VetriPaws | You own this brand | Fri | Open |

**Waiting on someone else · 3**

| What | Brand | Sits with (photo) | How long | Button |
|---|---|---|---|---|
| Revise the racing hoodie | Grunk Dolfer | Nick, client | 8 days | Nudge |
| 397-3: real person or AI? | Grunk Dolfer | Cole | 11 days | Nudge |
| 441 Mallet stills (example) | Lucky Golf | William · due Wed | 2 days | Open card |

**Foot of the list:** "Post my plan" (primary) · "I'm out today". Folded: "Done today · 2", "Brainstorm", "Saved ideas".

**One line for each other person** (for the switcher, Cole's view):

| Person | Role | Top row of Needs you today | Button |
|---|---|---|---|
| Cole | Owner | Confirm the notes from 8 calls · Agency · Only you can approve | Confirm notes |
| Noma | Creative strategist | Review 27 creator videos · Dartee Golf · You own this brand | Open the 27 videos |
| Ravo | Editor | Recut Jett-2 (example) · Lucky Golf · Assigned to you by Ahsan · Thu | Open card |
| William | Designer | Fix 412 Black Friday stills: "Nov 27 to 30" becomes "Ends Nov 30" · Grunk Dolfer · Your card was sent back | Open notes |
| Radhesh | Google | Fix Party Patch Google billing: "New form of payment required" · Party Patch · You run Google | Open Google Ads |
| Hamza | Amazon | Answer Cole's 10 Amazon questions (example: not sent yet) · Bonk Golf · Assigned to you by Cole | Open |

### Screen: NotificationBell (desktop panel, signed in as Cole)

Header icon: bell with "5". Panel title: "Notifications". Top right: "Settings" (opens Profile > Notifications). Filter chip: All brands.

**Tab: Needs you · 5**

| From (photo) | What | Brand | Age | Button |
|---|---|---|---|---|
| Locus | Approve Bonk Black Friday at $1,500 a day from Thu 6pm | Bonk Golf | 12 min | Approve |
| Locus | Confirm the notes from 8 calls | Agency | 5 h | Confirm notes |
| Rob, client | Rob typed "Approved!" on Yak cards 20 and 21. Send them to the client for a real approval | Yak Sports | 1 day | Send to client |
| Locus | 3 ad calls waiting (example count) | Dartee Golf | 5 h | Open calls |
| William | 412 Black Friday stills are ready for your review (example) | Grunk Dolfer | 40 min | Open card |

**Tab: Watching · 4**

| Dot | Line | Brand | Age |
|---|---|---|---|
| Amber | Spend is 67% below a normal day by now ($153 against $465). Planned cut after Early Black Friday | Grunk Dolfer | 2 h |
| Amber | MER last 7 days under 1.50x (your alert) | Lucky Golf | Nov 19 |
| Red | Google: "New form of payment required" | Party Patch | 1 day |
| Grey | Shopify checkout outage, working again | All brands | Nov 23 |

**Tab: Done today · 4**

| Line | Time |
|---|---|
| Bonk Golf daily sent to the client | 7:00am |
| Dartee Golf daily sent to the client | 7:00am |
| Ahsan posted the Grunk and VetriPaws week plans | 8:14am |
| Yak Black Friday raised $100 to $150, approved by you | 9:02am |

Foot: "Open My day".

### Screen: NotificationSettings (Profile > Notifications, signed in as Ahsan)

Title: "Notifications". Sub line: "Choose how Locus reaches you. The bell always keeps everything."

**Grid** (columns: Locus bell · Slack DM · Email · Phone push)

| Kind | Example under the label | Bell | Slack | Email | Push |
|---|---|---|---|---|---|
| Needs my yes | "Approve the Lucky brief" | Always | On | Off | On |
| Assigned to me | "Cole gave you: Jett-2 recut brief" | Always | On | Off | Off |
| Due at a time today | "5pm: Lucky ads go live at 6pm" | Always | On | Off | On |
| Client replied or is waiting | "Nick replied on the hoodie" | Always | On | Off | On |
| My card was sent back | "441: tighten the headline" | Always | On | Off | Off |
| Someone I was waiting on finished | "William finished 441" | Always | On | Off | Off |
| Mentioned in a comment | "@Ahsan which hook?" | Always | On | Off | Off |
| Outage or zero spend on a live brand | "Meta is down" | Always | On | Off | On |

Email column head carries a small tag: "Coming after Slack". Push column head: "This phone is on" or the button "Turn on on this phone".

**Daily summary card:** On · 5:00am · Weekdays · goes by Slack DM (choices: Slack DM / Email / Both). Preview line: "Ahsan, 4 things need you today. Reply to Nick about the hoodie."

**Quiet hours card:** 7:00pm to 5:00am · Weekends quiet · May break quiet hours: Outages only (choices: Nothing / Outages only / Outages and a client waiting). Grey line: "A thing reminds on its due day, then 1, 3 and 7 days after, then goes quiet. It stays in the bell."

**My devices card:** "iPhone · added Nov 24 · Send a test · Remove" / "Chrome on this computer · Turn on". When opened in a phone browser tab: "To get notifications on this iPhone: 1. Tap Share. 2. Add to Home Screen. 3. Open Locus from the home screen and come back here."

**Slack card:** "Linked as @Ahsan Abidi". Button: "Send me a test DM".

**Cole's view of the team** (Agency settings > Sending and notifications, same columns as the mock's "Each person chooses" table plus two):

| Person | Role | Summary | By | Push | Email | Quiet hours |
|---|---|---|---|---|---|---|
| Cole | Owner | 5:00am, every day in sale weeks | Slack DM | iPhone on | Off | 9pm to 5am |
| Ahsan | Creative strategist | 5:00am, weekdays | Slack DM | iPhone on | Off | 7pm to 5am |
| Noma | Creative strategist | 5:00am, weekdays | Slack DM | Not set up | Off | 7pm to 5am |
| Ravo | Editor | 5:00am, weekdays | Slack DM | Not set up | Off | 7pm to 5am |
| William | Designer | 5:00am, weekdays | Slack DM | Not set up | Off | 7pm to 5am |
| Radhesh | Google | Mondays 5:00am | Slack DM | No login yet | Off | 7pm to 5am |
| Hamza | Amazon | Mondays 5:00am | Slack DM (guest) | No login yet | Off | 7pm to 5am |

Push and quiet hour values here are examples. Radhesh and Hamza post a week plan, not a daily one **[V: checkin.js:38-45]**, so their summary defaults to Mondays.

### Screen: Profile (signed in as Ravo)

Tabs: **Profile** · Notifications · Sign-in.

**Left card:** large round photo. Under it: "From Slack". Buttons: "Upload a photo" · "Use my Slack photo" (greyed while it is the Slack one). Line: "Shown on your comments, your tasks and in meetings."

**Right card, fields:**

| Label | Value | Note under it |
|---|---|---|
| Name | Ravo | "What the team sees" |
| Full name | (as in Slack) | |
| Role | Editor | "Set by Cole" (locked) |
| Brands | Lucky Golf · Grunk Dolfer · Dartee Golf · Bonk Golf (example) | "Set by Cole" (locked). Chips |
| Time zone | (placeholder: confirm with Ravo) | "Due times and your daily summary use this" |
| Working hours | 9:00am to 5:00pm, Mon to Fri (placeholder) | "Teammates see when you are off" |
| Out | Off. Button: "I'm out today" · "Out until..." | |
| Slack | Linked | |
| Email | (sign-in address) | "Used for sign in. Notification email is off" |

**Strip under the cards, "This is how you appear":** three small previews side by side: a comment ("Ravo · 2h · Recut is up, v3"), a task row ("Recut Jett-2 · Lucky Golf · photo · Thu"), a meeting line ("Promises: Ravo · Jett-2 recut by Thursday").

**The team, as Cole sees it on Agency settings > Team** (one card per person: photo, name, role, brands, status):

| Person | Role | Brands | Photo from | Status line |
|---|---|---|---|---|
| Cole | Owner | All brands | Slack | Working now |
| Ahsan | Creative strategist | Grunk Dolfer, Lucky Golf, VetriPaws, SpeedIn | Slack | Working now |
| Noma | Creative strategist | Dartee Golf, Bonk Golf, Ice & Gold, Yak Sports, Party Patch | Slack | Working now |
| Ravo | Editor | (to confirm) | Slack | Off until 8am (example) |
| William | Designer | (to confirm) | Slack | Working now |
| Radhesh | Google | Lucky Golf, Grunk Dolfer, Bonk Golf, Dartee Golf | Slack | No Locus login yet |
| Hamza | Amazon | Bonk Golf | Slack | No Locus login yet |

Brands for Ahsan and Noma **[V: mywork.js:48]**, for Radhesh and Hamza **[V: checkin.js:43-44]**. Ice & Gold is listed under Noma in code, but Fela now runs its buying herself (memory, 11-20).

### Screen: PhoneMyDay (390 wide, signed in as Cole)

**Top bar:** Cole's photo (left, opens Profile) · "My day" · bell with "5" (right).

**Line under the bar:** "Tue Nov 24 · 5 need you · 1 at 6pm Thu"

**Needs you today · 5** (each row is a card: line 1 what, line 2 brand chip + why in grey, right side the due, full-width button at the bottom of the card)

| What | Brand · why | Due | Button |
|---|---|---|---|
| Confirm the notes from 8 calls | Agency · Only you can approve | Today | Confirm notes |
| Send Yak cards 20 and 21 to the client | Yak Sports · Rob typed "Approved!", never sent | 1 day late (red) | Send to client |
| 3 ad calls waiting (example count) | Dartee Golf · You are the buyer | Today | Open calls |
| Approve the Shopify app's new permissions | Agency · Only you can approve | Today | Open |
| Review 412 Black Friday stills (example) | Grunk Dolfer · William sent it for review | Today | Open card |

**This week · 4** (compact rows, no button until tapped)

| What | Brand | Due |
|---|---|---|
| Raise Black Friday to $1,500 a day (needs your yes) | Bonk Golf | Thu 6:00pm |
| Send Hamza the 10 Amazon questions | Bonk Golf | Wed |
| Give Ahsan half a day for the 50 ad tag check | Agency | Fri |
| Switch on Cyber Monday ads, 6 brands | All brands | Sun 12:00am |

**Waiting on someone else · 3** (photo of who, days)

| What | Sits with | How long |
|---|---|---|
| Black Friday ads sign off | Floyd, Bonk Golf | 4 days |
| New B-roll based on Jett's winning video | Client, Dartee Golf | 22 days · gone quiet |
| Revise the racing hoodie | Nick, Grunk Dolfer | 8 days |

**Bottom bar (5 tabs):** My day (on) · Home · Ads · Ask · More.

**Behaviours:** swipe a card left for Snooze, right for Not mine. Tap the brand chip to filter. Buttons at thumb height. The bell opens as a sheet from the bottom with the same three tabs. Pull down to refresh.

**Lock screen push that goes with it:** "Locus · Bonk Golf: approve $1,500 a day before 6pm". A tap opens the Bonk row in My day.

---

## Not verified, in one place

- How Linear, Asana, Things 3, Height and Notion lay out their task homes: from memory, not fetched today. Height may no longer be sold.
- Web push rules for iPhone (16.4, home screen only), Android and desktop: from memory, not tested on a device. Whether push buttons work the same on each.
- Whether a notification email can be sent from a new alias with the Google access Locus has.
- Each person's time zone, working hours and brand list (Ravo and William have no brand map in code).
- Whether tasks can already hold a time of day, not only a date.
- The meeting mocks were not opened today, so "names as text" there is carried from round 6 and 8.
- Sample rows marked (example) are not read from live data. The counts (12 videos, 3 ad calls, 8 calls to confirm) come from round 8's samples or are examples.
- Which code the live workers run today. This worktree may be behind main.
- Sizes for every build step.
