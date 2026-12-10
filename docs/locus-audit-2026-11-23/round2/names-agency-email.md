# Round 2: names. Agency portals, ops tools, and email and SMS tools

Date: 2026-11-23. Adds to `../market.md` and `../gameplan.md`. Does not repeat them.

## How to read this

Every label below carries a tag for how sure it is.

- **[page]** I fetched the vendor's own page and the label is on it.
- **[search]** The label came from a search engine's summary of the vendor's own help page. Probably right, not read by me word for word.
- **[memory]** I know it from before, could not get a page to confirm it today. Treat as a guess.

Honest limits of this pass:

- No tool was opened signed in. Every menu is from help centers and marketing pages.
- Attentive's help center blocked every fetch (403). Its menu is [search] and [memory] only.
- Klaviyo's current sidebar is not printed in any one help article I could reach. It is pieced together from three sources.
- ClickUp's help center blocked the fetch (403). Asana's two navigation articles returned no body. Moxo's articles returned 404.
- SPP.co is now called Wayfront. spp.co redirects to wayfront.com. [page: https://wayfront.com/features/client-portal]
- Copilot (copilot.app) is now called Assembly. [search: https://assembly.com/llm-info]
- The cheapest way to close the Klaviyo and Attentive gaps is 10 minutes signed in, reading the left rail. I did not do that.

Locus labels judged here come from `../gameplan.json` (key `menu`) and the same table in `../gameplan.md:141-200`.

---

## Part 1. What the tools call things (verbatim)

### 1a. Email and SMS tools

**Klaviyo**

- Sidebar, 2022 redesign: Home. Audience opens to "Lists & Segments" and "Profiles". Content holds "Images & Brand", "Coupons", "Templates", "Products". Analytics opens to "Dashboards", "Metrics", "Benchmarks", "Custom Reports". [search: https://community.klaviyo.com/product-updates-announcements-51/understanding-the-new-klaviyo-experience-5595]
- Help paths in current articles: "Analytics > Deliverability" (some accounts show "Channel health" instead), with tabs "Score", "Reports", "Bounce details". "Audience > Lists & segments", then "List growth" on a list. "Analytics > Dashboards". [search: https://help.klaviyo.com/hc/en-us/articles/115000201131-How-to-Monitor-Deliverability-Performance , https://help.klaviyo.com/hc/en-us/articles/360047399472-Getting-Started-with-Reporting]
- Home page cards: "Pick up where you left off", alerts, "Business performance summary", "Top-performing flows", "Recent campaign messages". Buttons: "View all flows", "View all campaigns", "View dashboard". [page: https://help.klaviyo.com/hc/en-us/articles/115005076707]
- Klaviyo.com product menu "Featured": "Reviews", "Campaigns", "Flows", "Segmentation", "Forms". [page: https://www.klaviyo.com/product/whats-new/intuitive-navigation]
- Top-level "Campaigns", "Flows", "Sign-up forms", "Conversations", "Reviews" as sidebar items: [memory]. Not confirmed by a page today.

**Attentive** (Ice & Gold uses it)

- Help center guide areas: "Sign-up units", "Subscriber segments", "Campaigns", "Journeys", "Concierge", "Offers". [search: https://help.attentive.com/]
- Other named places: the "Conversations" tab (subscriber replies), the "Analytics Dashboard", "Brand Kit", a personalized homepage. [search: https://help.attentive.com/hc/en-us/articles/4415696076692 , https://help.attentive.com/hc/en-us/articles/6424104815508-Get-started-segmenting-current-subscribers]
- Its word for an automation is **Journeys**. Its word for people is **Subscribers**. Its word for a popup is **Sign-up unit**.
- Full tab order: not confirmed. The platform tour is a video and the page is blocked. [https://help.attentive.com/hc/en-us/articles/360051737612-Attentive-platform-tour]

**Postscript**

- Side menu has "Messaging", which leads to "Automations", "Flow Builder" and "Segments". A separate "Campaigns" page lists "Open Campaigns" and "Sent Campaigns". There is a "Flows Dashboard" and a "Dashboard". [page and search: https://help.postscript.io/hc/en-us/articles/4410969319067]
- "Responses" tab for subscriber replies. [search: https://postscript.io/features]
- Help center sections: "Start Here", "Using Postscript", "Compliance", "Automations", "Segments", "Campaigns", "List Growth", "Integrations", "AI", "What's New". [page: https://help.postscript.io]
- Postscript itself runs two words for one thing (Automations and Flows), and its own help calls out "Important changes to Legacy Popups, Campaigns, and Automations". A warning about what happens when names drift. [search: https://help.postscript.io]

**Sendlane**

- Help center sections: "SMS", "Audience management", "Beacon site tracking", "Automations", "Campaigns", "Email builder", "Forms", "Integrations", "Reporting", "Reviews", "Coupons". [page: https://help.sendlane.com]
- Dashboard sections in order: "Weekly Digest", "Contacts, Email, and SMS" (three sub-blocks: "Contacts", "Email", "SMS"), "Revenue", "Stores", "Latest Campaigns", "Automations", "Forms", "Site Tracking". [page: https://help.sendlane.com/article/329-dashboard-overview]

**Omnisend**

- Main menu "Dashboard" with "Goals", "Overview", "Live View". Overview has "Sales Performance" and "Audience Growth". [page: https://support.omnisend.com/en/articles/2901036-navigate-your-omnisend-dashboard]
- Tabs: "Campaigns", "Automation", "Audience", "Reports", "Forms". Reports has "Sales", "Campaigns", "Automations". [page: https://support.omnisend.com/en/articles/1279480-omnisend-glossary-of-terms and the dashboard article above]

**The five tools side by side**

| Idea | Klaviyo | Attentive | Postscript | Sendlane | Omnisend |
|---|---|---|---|---|---|
| One-off send | Campaigns | Campaigns | Campaigns | Campaigns | Campaigns |
| Automated send | Flows | Journeys | Automations and Flows | Automations | Automation |
| The people | Audience > Lists & segments, Profiles | Subscribers, Segments | Segments (Subscribers [memory]) | Audience (Contacts) | Audience (Contacts) |
| How people join | Sign-up forms [memory], Forms | Sign-up units | List Growth, Popups | Forms | Forms |
| Replies | Conversations [memory] | Conversations | Responses | not found | not found |
| Discounts | Coupons | Offers | not found | Coupons | not found |
| Numbers | Analytics (Dashboards, Metrics, Benchmarks, Deliverability, Custom Reports) | Analytics Dashboard | Dashboard | Reporting | Reports |

What this says: "Campaigns" is the one word all five share. Nobody agrees on the automation word. Nobody calls the people page "List".

### 1b. Agency client portals and ops tools

**AgencyAnalytics** (new navigation, July 2025)

- Left nav in order: "Homepage / Client Page", "Clients", then group **Analysis**: "Reports", "Roll-up Dashboards". Group **Project Management**: "Goals", "Tasks", "Alerts", "Notifications". Group **Management**: "Data Sources", "Custom Metrics", "Templates", "Bulk Actions". Then "Exports", "Help & Support", "Settings", "Users". [page: https://help.agencyanalytics.com/en/articles/13890222-getting-started-guide]
- Client Profile tabs: Dashboards, Reports, Tasks, Goals, Alerts, Integrations, Users. [search: https://help.agencyanalytics.com/en/articles/11654486-agencyanalytics-has-a-new-look]
- Client portal page lists: live dashboards, a date range picker the client controls, reports, messaging and tasks shared with the client, goals with progress and annotations, a login per client, the agency's logo, colors and domain. The agency can sign in as a client user to check what they see. [page: https://agencyanalytics.com/features/agency-client-portals]

**Whatagraph** (3.0)

- Named areas: "Homepage", "Insights", "Spaces", "Reports", "Overviews", "Sources", "Source Group", "Global Search", "Quick Create". You can pin reports, spaces and overviews to the sidebar. [page: https://help.whatagraph.com/en/articles/12180729-welcome-to-whatagraph-3-0-a-cleaner-faster-and-smarter-experience]
- Goals and alerts live inside Overviews. [search: https://help.whatagraph.com/en/articles/11204869-how-to-set-goals-and-alerts-in-your-whatagraph-overviews]

**ManyRequests** (the closest thing to Locus's Requests page)

- Client sidebar in order: "Dashboard", "Requests", "Services", "Credits" (if on), "Hours" (if on), "Organization" (owner only), "Messages", "Reports" (if allowed), "Invoices", "Storage", "Settings > Profile and account", "Brands", "Extensions". [page: https://help.manyrequests.com/en/articles/5440247-client-experience-and-client-view]
- A "Create Request" button sits top right on every page. [same page]
- Profile tabs: "Profile information", "Notification preferences", "Security", "Subscription", "AI assistants". [same page]

**SPP.co, now Wayfront**

- Client portal areas: a "Dashboard" home built from blocks (videos, tasks, services, FAQs, embeds, forms), "Orders", "Files", "Invoices", "Team" (the client invites their own people), notifications the client can choose. Helpdesk adds a "Tickets" link. The agency edits the menu in "Settings → Sidebar". [page: https://wayfront.com/features/client-portal , https://wayfront.com/help/knowledgebase/menu-editor]
- Default sidebar list: not printed anywhere I could reach.

**Teamwork.com**

- Sidebar: "Home", "Inbox", "Projects", "Tasks", "Time", then "More" holding "Calendar", "Proofs", "Templates", "Everything". [page: https://support.teamwork.com/projects/using-teamwork/navigating-teamwork]
- "Clients" is its own left menu item (it used to be "Companies" under People). [search: https://www.teamwork.com/blog/introducing-clients-view/]

**Productive.io**

- Project tabs: "Tasks", "Docs", "Budgets", "Time", "Reports", "Activity", "Deals", "Invoices", "Forms", "Expenses", "Purchase Orders", "Scenarios", "Feed". [page: https://help.productive.io/en/articles/11791217-navigating-projects-tabs-and-layout]
- Budget tabs: Overview, Services, Time, Expenses, Invoices, POs. A "View as client" option previews the client's view. [search: https://help.productive.io/en/articles/9246352-budget-navigation]

**ClickUp** (4.0)

- "Home" at the top of the Global Navigation. The Home Sidebar holds Inbox, Chat, assigned comments, the Hierarchy (Spaces) and favorites. "More" holds Hubs, App Center, Planner, AI Hub. [search: https://help.clickup.com/hc/en-us/articles/32050886697495-What-is-Global-Navigation]
- Users have open feature requests to undo parts of it ("change 4.0 sidebar navigation back", "bring back Favorites"). [search: https://feedback.clickup.com/feature-requests/p/change-40-sidebar-navigation-back]

**Asana** (Mobius uses it)

- Sidebar: Home, My tasks, Inbox, Insights (Goals, Reporting, Resourcing, Portfolios), starred, Projects, Teams. A newer layout groups tools by type of work and puts extras under "More". [search: https://help.asana.com/s/article/navigating-asana , https://help.asana.com/s/article/new-navigation-in-asana]
- Asana rolled a sidebar change back after complaints ("Bringing back the original sidebar"). [search: https://asana.com/inside-asana/rolling-back-sidebar]

**Basecamp**

- Tools: "Message Boards", "To-dos", "Hill Charts", "Card Tables", "Campfire" (chat), "Calendar", "Automatic Check-ins", "Docs & Files". Personal: "My Bar" with "My Tasks", "Events", "Today", "Bookmarks", "Notes". Cross-project: "Reports", "Everything", "The Lineup", "New for you", "Activity". [page: https://basecamp.com/features]
- "Client mode": the agency decides, project by project, what a client can and cannot see. [page: https://basecamp.com/features]

**Copilot, now Assembly**

- Built-in apps on from the start: "Home", "Messages", "Files", "Payments". Added as needed: "Tasks", "Contracts", "Forms". Also "Helpdesk" and "Client Home". [page: https://assembly.com/guide/intro-to-apps ; search: https://copilot.com/guide/intro-to-apps]
- Example client apps: onboarding wizard, client performance dashboard, document collection (the client sees a checklist, uploads, tracks status), markup and comments, service request intake. [page: https://assembly.com/llm-info]
- The agency can rename apps in the client menu and set which client sees which app. [search: G2 reviews, https://www.g2.com/products/assemblysoftware/reviews]

**Moxo**

- "Timeline" holds "Workspaces". Client dashboard modules: "Your Flows", "Your Team", "Groups & Topics", "Client Resources". Workspace tabs for clients: "Files", "Meetings". [search: https://support.moxo.com/hc/en-us/articles/28601031054733 , https://support.moxo.com/hc/en-us/articles/22265242807821]
- Note: Moxo uses "Flows" to mean a client workflow, not an email automation. One more reason "Flows" alone is not a self-explaining word.

**What a client sees in these portals, counted**

| Client menu item | Who has it |
|---|---|
| Home or Dashboard | Assembly, ManyRequests, Wayfront, AgencyAnalytics, Moxo |
| Messages | Assembly, ManyRequests, AgencyAnalytics, Moxo, Basecamp |
| Files (or Storage, Docs & Files) | Assembly, ManyRequests, Wayfront, Basecamp, Moxo |
| Invoices or Payments | Assembly, ManyRequests, Wayfront, Productive |
| Requests (or Orders, Tickets, Tasks) | ManyRequests, Wayfront, AgencyAnalytics, Assembly |
| Reports | ManyRequests, AgencyAnalytics, Wayfront |
| Services, Credits, Hours (what you bought and what is left) | ManyRequests, Productive, Wayfront |
| Contracts | Assembly |
| Team or Organization (client adds own people) | ManyRequests, Wayfront |
| Notification settings | ManyRequests, Wayfront, AgencyAnalytics |
| Help, FAQ | Assembly, AgencyAnalytics, Wayfront |

A typical client portal menu is 6 to 9 nouns. Locus's client rail has 9 groups, which is in range. The difference is which nouns.

---

## Part 2. Verdict on each proposed Locus label

Scale: **Keep** (the market uses this word or it is plainer than theirs), **Change** (a better word exists), **Watch** (fine, with a small risk).

### Email and SMS (`../gameplan.md:187-189`)

| Label | Verdict | Why | Better word |
|---|---|---|---|
| Email and SMS (group) | Keep | Klaviyo's own product names are "Email marketing" and "SMS marketing". Sendlane's dashboard block is "Contacts, Email, and SMS". [page] | none |
| Campaigns | Keep | The only word all five tools share. | none |
| Campaigns > Upcoming, Sent, Subject lines | Keep | Postscript says "Open Campaigns" and "Sent Campaigns". "Upcoming" is plainer than "Open". | none |
| Flows | Watch | Klaviyo's word, and five of six Mobius brands are on Klaviyo. But Attentive says Journeys, Sendlane and Omnisend say Automations, and Moxo uses Flows for something else. A client who never opens Klaviyo will not know it. The Locus purpose line already has to explain it with the word "automations". | Second choice: **Automations**. My call: keep Flows, because the team says it all day and the purpose line sits under it. This is a judgment, not a finding. |
| Flows > Must-have flows, All flows | Keep | Plain. | none |
| List | **Change** | No tool calls this page "List". It is the weakest label in the group. "List" also reads as a view type, and Creative > Production already has a sub tab called "List" next to "Board" (`../gameplan.md:190`). A client sees the bare word and cannot tell a list of what. | **Subscribers**. It is Attentive's and Postscript's word, it works for email and SMS, and a client knows it. "Audience" is Klaviyo's, Omnisend's and Sendlane's word but in Locus it would collide with Meta audiences under Ads. |
| List > Growth, Segments | Keep, add one | Every tool has a top-level place for how people join: Sign-up forms, Sign-up units, List Growth, Forms. Locus plans it as backlog E9 inside this page (`../gameplan.md:696`). | Sub tabs: **Growth, Sign-up forms, Segments** |

For Attentive brands the gameplan already swaps wording inside the page (E15, `../gameplan.md:702`). If Flows stays, the Attentive brand should read "Journeys" there, since that is the word on Fela's screen. [search: https://help.attentive.com/]

### Calendar (`../gameplan.md:193-196`)

| Label | Verdict | Why | Better word |
|---|---|---|---|
| Calendar | Keep | Basecamp "Calendar", Teamwork "Calendar". [page] | none |
| This week | Watch | Clear under Calendar. The risk is the pile of time words used as names: Today, This month, This week, Live now, Sale now, plus a "This month" sub tab under Results > Month. Each one says when, none says what. Not worth changing alone. | If one goes, make it this: "Going live" |
| Offers | Keep | Attentive uses "Offers" as a named area. Klaviyo and Sendlane say "Coupons", which is narrower. [search] | none |
| Sale now (fallback when the season has no name) | **Change** | Nobody says "sale now". It reads like half of "on sale now". Its first sub tab is "Now", so the path reads Sale now > Now. In practice the season's own name shows ("Black Friday"), so this is only the fallback. | **Current sale**. Sub tabs: **Pace**, Goals and budget, Offers. |

### Reports (`../gameplan.md:197-198`)

| Label | Verdict | Why | Better word |
|---|---|---|---|
| Reports | Keep | AgencyAnalytics, ManyRequests, Omnisend, Productive, Basecamp all use it. [page] | none |
| Weekly, Monthly, Daily | Keep | Plain. | none |
| Shared links (agency view) | Keep | It is a control page: copy a link or switch it off. No tool has a better word. AgencyAnalytics has "Exports", which is a different thing. | none |
| Shared links (client view) | **Change** | No client portal shows a client a page of "links". They show **Files** (Assembly, Wayfront, Moxo), "Storage" (ManyRequests) or "Docs & Files" (Basecamp). A client looking for the Black Friday plan we sent will look for a file or a document, not a link. | **Files** in the client view: pages we shared plus anything attached to a request. Guess: this is a small change if the page is the same index with a different title and no off switch. Not checked in code. |
| To send (agency) | Keep | Says what to do. | none |

### Requests (`../gameplan.md:199`)

| Label | Verdict | Why |
|---|---|---|
| Requests | Keep | ManyRequests uses the exact word, with a "Create Request" button on every page. Assembly calls it "service request intake". Wayfront says "Orders" and "Tickets", which are worse. [page] |
| Waiting on Mobius, Waiting on you, Done | Keep | Better than any tool's status names. It covers both directions, which ManyRequests does not. |

One thing to copy: ManyRequests keeps "Create Request" top right on every page. Locus should keep a **New request** button in the client's top bar, not only on the Requests page. [page: https://help.manyrequests.com/en/articles/5440247-client-experience-and-client-view]

### Brand settings (`../gameplan.md:200`)

| Label | Verdict | Why | Better word |
|---|---|---|---|
| Brand settings | Keep | Tools say "Settings". "Brand" tells it apart from Agency settings. | none |
| About | Keep | | none |
| Brand file | Watch | ManyRequests has a client menu item called "Brands" for the same idea. AgencyAnalytics says "Client Knowledge". Nobody says "file". [page] | **Brand guide** is the phrase clients already use for this. A guess on taste, not a finding. |
| Goals and ad rules | Keep | AgencyAnalytics says "Goals". | none |
| Integrations | Keep | AgencyAnalytics says "Integrations" and "Data Sources". | none |
| Check the numbers | **Change** | The only verb phrase in a row of nouns. It does not say whose numbers or what happens. | **Data check** |
| People | Keep | Wayfront says "Team", ManyRequests "Organization", AgencyAnalytics "Users". "People" is plainest. | none |
| Slack and sending (team) | **Change** | Every portal calls this **Notifications** (ManyRequests "Notification preferences", AgencyAnalytics "Notifications", Wayfront). "Sending" is vague. | **Notifications** |
| Client access (team) | Keep | | none |

### Agency groups (`../gameplan.md:141-163`)

| Label | Verdict | Why | Better word |
|---|---|---|---|
| All brands | Keep | AgencyAnalytics "Roll-up Dashboards", Asana "Portfolios", Teamwork and Basecamp "Everything". "All brands" is plainer than all of them. | none |
| All brands > Us or everyone | **Change** | Reads like a riddle until you read the purpose line. | **Market check** The gameplan tried this word first and dropped it for "Us or everyone" because the name "must say what it answers" (`../gameplan.md:242`, `:904`, `:1310`). I disagree: a question as a menu label is the odd one out in a rail of nouns, and the purpose line already asks the question. Cole's call.. A noun, and it says what the page is. |
| Clients | Keep | AgencyAnalytics and Teamwork both have a top-level "Clients". [page] | none |
| Clients > All clients | Watch | "All brands" is a group and "All clients" is an item two groups down. Same set of companies, two words. The split itself is right (results against relationship) and AgencyAnalytics splits the same way. | **Client health**. Its first sub tab is already "Health". |
| Clients > New clients | Keep | Productive says "Deals", Assembly says "CRM". Both are jargon. | none |
| Mobius | Watch | No tool names a group after the agency. They say "Management" (AgencyAnalytics), "Settings", "Admin". "Mobius" is clearer for this team today. It breaks the day Locus is sold to another agency. | Keep. Store it as the agency's name, not as fixed text, so it changes itself later. |
| Mobius > System health | Keep | "Status" is the industry word but vaguer. | none |
| Tasks (top bar) | Keep | Teamwork "Tasks", AgencyAnalytics "Tasks", Asana "My tasks", Productive "Tasks", Basecamp "My Tasks". Universal. | none |
| Tasks > Mine, Everyone | Keep | | none |
| Meetings | Keep | Moxo uses "Meetings" for the same thing. Nobody uses "Calls". | none |

### Summary of proposed word changes

1. Email and SMS > **List** becomes **Subscribers**, with a **Sign-up forms** sub tab.
2. Calendar > **Sale now** (fallback only) becomes **Current sale**, first sub tab **Pace**.
3. Reports > **Shared links** becomes **Files** in the client view only.
4. Brand settings > **Check the numbers** becomes **Data check**.
5. Brand settings > **Slack and sending** becomes **Notifications**.
6. All brands > **Us or everyone** becomes **Market check**.
7. Clients > **All clients** becomes **Client health** (soft).
8. Brand settings > **Brand file** becomes **Brand guide** (soft, taste).
9. Flows stays. Attentive brands read **Journeys**.

Everything else in the asked list holds up against the market.

---

## Part 3. What a client portal usually has that Locus lacks

Sorted by how many portals have it. "Planned" means a backlog row already exists in `../gameplan.md`.

| # | Portal staple | Who has it | Locus today | Planned? | My take |
|---|---|---|---|---|---|
| 1 | **Files**: one place for everything we sent and everything they sent | Assembly, ManyRequests, Wayfront, Basecamp, Moxo | Library is creative assets. Shared links is a link index. Files go by Slack, Drive, Frame (`../gameplan.md:1028`). | Partly. P4 attach to a request (phase 2), K8 upload link (phase 7). No Files page. | Biggest gap. Rename the client's Shared links to Files and let P4 attachments land there. |
| 2 | **Messages** inside the portal | Assembly (its default first app), ManyRequests, AgencyAnalytics, Moxo, Basecamp | Slack | No, on purpose | Do not build chat. A reply thread on each request is enough. Guess: check that requests have replies a client can write. |
| 3 | **Invoices or Billing** the client can see | Assembly, ManyRequests, Wayfront, Productive | Stripe email | Yes. P9, phase 5 (`../gameplan.md:739`) | Fine as planned. Call it **Billing**, the word in the gameplan already. |
| 4 | **What you bought and what is left**: Services, Credits, Hours | ManyRequests, Productive, Wayfront; Teamwork retainers | Nothing a client sees | No | New idea: one line on client Home, "This month: 14 of 20 ads delivered". Only useful if retainers have a unit count. I do not know if they do. |
| 5 | **Agreement or contract** visible to the client | Assembly | Mobius > Billing > Agreements, Cole only | Yes, inside P9 | Fine as planned. |
| 6 | **Notification settings** the client controls | ManyRequests, Wayfront, AgencyAnalytics | One email a day at most (open question 15). "Your profile" exists in Agency settings only. | No | Small. A client needs "email me when you need something: yes or no" under their profile. |
| 7 | **Client adds their own teammates** | ManyRequests "Organization", Wayfront "Team" | Brand settings > People. Invites are sent by Mobius (Agency settings > Clients > Client logins). | Not found | Ask Cole. Low cost if the invite call already exists. |
| 8 | **Onboarding checklist the client works through** | Assembly (onboarding wizard, document collection) | New clients > Onboarding is team side. A connect link exists. | Partly | Show the same checklist to the new client on their Home until it is done. |
| 9 | **Request types with a short form** | ManyRequests (intake form per service), Assembly Forms, Teamwork Intake forms | Free text request | Not found | Three types cover it: new ad idea, change to an offer or date, question. Guess. |
| 10 | **Help or FAQ for the client** | Assembly Helpdesk, AgencyAnalytics "Help & Support", Wayfront FAQ block | The Guide teaches the October menu and clients lose it (open question 3) | Help in the profile menu, team wording | Clients need one page: how to read Home, what MER means, how to ask for something. Fixed text, no model (rule 38). |
| 11 | **Goals with progress, and notes on charts** | AgencyAnalytics | Goals exist. Notes on charts do not. | Market rec 28 | Already known. |
| 12 | **"See it as the client"** | Productive "View as client", AgencyAnalytics sign in as the user | None | Yes. S12, phase 1 | Fine as planned. |
| 13 | **"New for you" since last visit** | Basecamp "New for you", Teamwork and ClickUp "Inbox", AgencyAnalytics "Notifications" | Client Home (P1) | Partly | Put a "new since you last looked" marker on client Home rows. No new page. |

### Email and SMS tools: what they have that the Locus pages lack

| Thing | Who has it | Locus | Planned? |
|---|---|---|---|
| Sign-up forms and popups as their own place | Klaviyo, Attentive (Sign-up units), Postscript (List Growth), Sendlane (Forms), Omnisend (Forms) | Nothing shown | E9, phase 5. Give it a sub tab name now so the menu does not change again in spring. |
| Deliverability | Klaviyo: Analytics > Deliverability with Score, Reports, Bounce details | Nothing | E13, "later". Klaviyo gives a ready score, so a one-tile version is cheap. The API for it is UNVERIFIED in the gameplan too. |
| Benchmarks against peers | Klaviyo: Analytics > Benchmarks | Two different benchmark tables | E16, phase 4 |
| SMS replies | Attentive "Conversations", Postscript "Responses" | Nothing | Not in the backlog that I found. Low value unless a brand answers texts. |
| Email, SMS and contacts shown as three blocks | Sendlane dashboard | One blend | Suggest an Email / SMS filter on Campaigns and Flows. Not a new tab. |
| Coupons tied to sends | Attentive "Offers", Klaviyo and Sendlane "Coupons" | Calendar > Offers is separate from Campaigns | Suggest each campaign row names its offer and links to Calendar > Offers. |

---

## Part 4. Two lessons from how these tools changed their menus

1. **Renames cost goodwill.** Asana rolled a sidebar change back. ClickUp 4.0 has open user requests to undo its new sidebar. Postscript carries "Legacy" Popups, Campaigns and Automations next to the new ones. AgencyAnalytics gave agencies a date and told them to warn their client users before the switch. [search: https://asana.com/inside-asana/rolling-back-sidebar , https://feedback.clickup.com/feature-requests/p/change-40-sidebar-navigation-back , https://help.postscript.io , https://help.agencyanalytics.com/en/articles/11654486-agencyanalytics-has-a-new-look] This backs the gameplan's freeze until April (open question 4). It also means the nine word changes above should go in before clients see the new menu on Dec 15, or not until April.
2. **Portals let the agency turn items on and off per client.** Assembly sets apps per client. Wayfront has a menu editor. Basecamp has Client mode per project. ManyRequests shows items "if enabled". The gameplan's PAGES table already has `client` and `if_on` fields (`../gameplan.md:590`), so Locus is on the same road. Do not build a menu editor. A per-brand on or off per page is enough.

## What I could not verify

- Klaviyo's exact current top-level sidebar order.
- Attentive's full tab list and order.
- Postscript's full side menu (only "Messaging", "Campaigns", "Dashboard", "Responses" seen).
- Wayfront's default client sidebar.
- Asana's and ClickUp's current sidebars, word for word.
- Moxo's client tabs, word for word.
- Whether a Locus client can today reply on a request, invite a teammate, or see any file list. These are stated from the gameplan, not from code.
