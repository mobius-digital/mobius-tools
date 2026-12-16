/* What's new: the dated list of app changes a brand or a teammate would notice (Hiro's "What's new", Dec 2026).
   Plain data, newest first, read by pages/whats-new (the page) and shell.js (the dot on the profile menu line).

   A release: { date: 'YYYY-MM-DD', title, items: [item] }
   An item:   { id, tag: 'New' | 'Improved' | 'Fixed', where: 'Ads > Meta', title, text, bullets: [[lead, rest]],
                link: { line, tab }, who: 'all' | 'team' | 'owner', small: true }
     who    'all' (default) = brands and the team; 'team' = the team and owner only (agency lines, things a client login
            cannot do); 'owner' = the owner only. A client login and See as client never see team or owner items.
     small  a short item: drawn in the two-across grid under the release's main items.
     link   a line id from menu.js and one of its tabs; tests/whatsnew.mjs fails on a line that does not exist.
     img    set from PICS below: { w, h, alt, phone }. The files are img/whatsnew/<date>-<id>-light.webp and -dark.webp,
            taken from the sample world by tools/whatsnew-shots.mjs (which prints w and h). Never a mock or a hand edit.
   Words: short, plain, American English, no em dashes, no exclamation marks, no Title Case (tests/whatsnew.mjs).
   Write only what shipped (git log on main). Add a new release on top. */

import { APP_NAME } from './config.js';
import { lineOf, canOpen } from './menu.js';

export const RELEASES = [
  {
    date: '2026-12-16',
    title: 'Documents open as the page itself',
    items: [
      { id: 'documents-page', tag: 'Improved', where: 'Reports > Documents', title: 'A document fills the screen, with the menu still there',
        text: 'Open a page made for the brand and it fills everything beside the menu, edge to edge, with one slim bar on top: back to all documents, the title, copy link and full screen.',
        bullets: [
          ['Full screen stays in the app.', 'The menu steps aside and the page gets the whole window. Press Esc or the button to come back.'],
          ['A pasted link opens first.', 'The page shows in about a second, and the rest of the app fills in around it.'],
          ['Find it by look.', 'The list shows a picture of each page, so you can spot the one you want.'],
        ],
        link: { line: 'reports', tab: 'documents' } },
    ],
  },
  {
    date: '2026-12-13',
    title: 'Where buyers go next, and plainer titles',
    items: [
      { id: 'customers-flow', tag: 'New', where: 'Customers > What they buy next', title: 'A flow chart of what first-time buyers buy next',
        text: 'The top of What they buy next is a flow chart: what people bought first on the left, what they bought in their second and third orders to the right. The thicker the band, the more people took that path.',
        bullets: [
          ['Follow one product.', 'Pick a first product and its paths light up, and the columns under the chart follow those people.'],
          ['Chart or table.', 'The switch in the card corner flips to the old table of paths.'],
          ['On a phone.', 'The chart becomes a list, so nothing is too small to read.'],
        ],
        link: { line: 'customers', tab: 'paths' } },
      { id: 'creative-best', tag: 'New', where: 'Creative > Best ads', title: 'The ads worth remaking, ready to download',
        text: 'Best ads lists the ads with the most Triple Whale sales, at least 10, at no more than a quarter over the goal cost per sale. Copies of one ad count once. Videos and stills are separate lists.',
        bullets: [
          ['Its own window.', '12 months by default, or 30 days, 90 days or all time. It never follows the dates at the top.'],
          ['Download.', 'Each card saves the video file or the full size picture, to remake it or hand it to a creator. A creator’s partnership video stays on their page.'],
        ],
        link: { line: 'creative', tab: 'best' } },
      { id: 'repeat-color', tag: 'Improved', where: 'Customers > Repeat buyers', title: 'Repeat buyers in color',
        text: 'First, second and third or later orders are now shades of orange instead of gray, so the second order stands out. Solid still means a click came first, striped means no click.',
        bullets: [['Overview too.', 'Time between orders on the Customers overview is now orange too, brightest for the 2nd order.']],
        link: { line: 'customers', tab: 'repeat' } },
      { id: 'plain-titles', tag: 'Improved', where: 'Every page', title: 'Every tab says what it answers',
        text: 'Each tab has its own plain title, like Meta ads, Store sales or Who comes back to buy again, instead of the area name on every tab.',
        bullets: [
          ['All time.', 'A card that ignores the dates you picked shows a lock on its dates, and says which window it uses when you point at it.'],
          ['Phones.', 'The top of the page takes less room, so the first number sits higher, and the bar no longer jumps as you scroll.'],
          ['Top bar.', 'On a medium screen, Data only and Suggestions move into the ⋯ menu, so every button stays on screen.'],
        ],
        link: { line: 'store', tab: 'sales' } },
      { id: 'review-carousels', tag: 'Improved', where: 'Review links', title: 'Carousels and sizes read right on a review link',
        text: 'On the link we send for a review, a carousel is one ad: its tile shows every slide at once, in swipe order, and a tap opens that slide full size.',
        bullets: [
          ['Sizes are a switch.', 'A 9:16 and a 4:5 of the same ad sit on one tile with a 9:16 or 4:5 switch, not as two versions.'],
          ['Notes stay on their slide.', 'A note or a mark belongs to one slide and one size, and the note box says which one.'],
          ['One answer for the ad.', 'Approve all approves every slide and size of the ad at once.'],
        ] },
      { id: 'video-posters', tag: 'Improved', small: true, who: 'team', where: 'Production and review links', title: 'Videos show a still before they play',
        text: 'Videos on production cards and review links show a frame from the video, and load the video only when someone opens it, so the page opens faster.',
        link: { line: 'production', tab: 'index' } },
    ],
  },
  {
    date: '2026-12-11',
    title: 'Buying calls rebuilt',
    items: [
      { id: 'checkin-calls', tag: 'Improved', who: 'owner', where: 'Agency > Buying check-in', title: 'Every live sales campaign with its call, from one set of rules',
        text: 'The check-in lists every live sales campaign with one call, worked out from the goals in Brand settings. The calls, the Buyer list and the morning read now agree.',
        bullets: [
          ['Yes, No and Undo.', 'Pick how much to raise (20, 30, 50 percent or your own), say Yes to one line or the whole call, or No with a reason. Every change lands in the Change Log with Undo.'],
          ['One move a day.', 'A budget that already changed today says so and is not offered a second raise.'],
          ['A new drop is never cut.', 'A new collection reads new drop and is held, so the fix is new ads, not less money.'],
          ['Launching.', 'What is due this week, each card’s launch date and where it goes.'],
        ],
        link: { line: 'checkin', tab: 'index' } },
    ],
  },
  {
    date: '2026-12-10',
    title: 'A new menu',
    items: [
      { id: 'tab-cuts', tag: 'Improved', where: 'Creative, Email / SMS, Store, Customers and Ads', title: 'Fewer tabs, one place for each question',
        text: 'Tabs that answered the same question are now one tab, and cards that showed up twice now show up once. Nothing was taken away: each old tab is a part of its new one.',
        bullets: [
          ['Creative.', 'All ads holds every ad, the ones wearing out and the themes. Tests stays.'],
          ['Email / SMS.', 'Campaigns holds the send calendar. Themes and tests holds the A/B tests and the one Best times to send.'],
          ['Store.', 'Products holds Bought together.'],
          ['Customers.', 'Repeat buyers holds Lifecycle and Retention. Product paths is now What they buy next, with the view by category from Overview.'],
          ['Ads.', 'Who got credit holds the orders with their clicks and Channel overlap.'],
          ['Old links work.', 'A saved link to an old tab opens its new tab at that part.'],
        ],
        link: { line: 'customers', tab: 'repeat' } },
      /* MENU-V2: these words follow the menu PR (feat/menu-v2). If that PR changes the groups, names or the rail,
         edit this item and the one under it to match before both ship. */
      { id: 'menu-v2', menu: true, tag: 'New', where: 'The menu', title: 'Every page in two groups: Numbers and Work',
        text: 'Numbers holds the pages you read: Home, Ads, Creative, Creators, Email / SMS, Store, Customers, Plan and Reports. Work holds the pages where things get done: Tasks, Production, Calendar, Files and Changes.',
        bullets: [
          ['Overview first.', 'Every area opens on its Overview, and Ads now opens on its Overview too.'],
          ['New homes.', 'Tasks is the old My day, Production moved out of Creative, Calendar opens the Plan calendar and Files is the old Creative > Library.'],
          ['A rail with names.', 'The rail is open with labels. Fold it to icons and point at one to see its pages.'],
          ['Breadcrumb.', 'On a wide screen the top of every page says where you are, like Ads > Meta.'],
          ['Old links work.', 'A saved link to an old page still opens the right place.'],
        ],
        link: { line: 'ads', tab: 'channels' } },
      { id: 'home-one-card', tag: 'Improved', where: 'Home', title: 'Sales, spend, MER and cost per new customer in one card',
        text: 'The top of Home is one card: store sales, ad spend, MER and cost per new customer side by side, with one chart under them for the dates you picked.',
        bullets: [
          ['Point at a day.', 'The chart shows all four numbers for that day in one box.'],
          ['Tap a number.', 'The chart switches to it; tap it again to open it. Store sales is the default, and your pick is saved on this device.'],
          ['Today by the hour.', 'Pick Today and the chart goes hour by hour, so the separate Today so far card is gone. Sales by day is gone too: the main chart does its job.'],
        ],
        link: { line: 'home', tab: 'index' } },
      { id: 'backoffice', tag: 'New', who: 'owner', where: 'Agency > Back office', title: `See what breaks, and whether ${APP_NAME} is up`,
        text: 'Every error anyone hits on a screen or in the engine is listed once, with how often, who and where. Mark one fixed and it opens again if it comes back.',
        bullets: [
          ['Uptime.', `${APP_NAME} is checked every 10 minutes from outside, and every outage is listed on the page.`],
          ['More on the same page.', 'Scheduled jobs, releases with roll back, who uses what, and the Claude bill.'],
        ],
        link: { line: 'backoffice', tab: 'index' } },
      { id: 'alerts-deck', tag: 'New', who: 'team', where: 'Agency > Automations and Reports > Monthly', title: 'Two new alerts, and the monthly report as slides',
        text: 'Two ready-made automations to switch on, and an Export as slides button on every monthly report.',
        bullets: [
          ['A number out of its usual range.', 'Tells you when yesterday\'s store sales, orders, spend, MER, ROAS or another number came in more than 15% under the lowest of the same weekday over the last 8 weeks. A cost like CPA tells you when it rises 15% over the highest. On a steady number that is about 1 day in 50 or fewer, so it means something. A day with no data, or not fully synced, is never called a drop.'],
          ['A flow stopped sending.', 'Tells you when a Klaviyo flow that was sending has sent nothing for 2 days. Flows switched off on purpose are left out. Brands on Attentive are skipped, since this needs Klaviyo.'],
          ['Slides with notes.', 'Seven slides from the month\'s report, each with speaker notes AI writes from the numbers. Edit the notes, save them, and download a PowerPoint file that opens in Keynote and Google Slides too.'],
        ],
        link: { line: 'reports', tab: 'monthly' } },
      { id: 'tests-card', tag: 'New', where: 'Creative > Tests and Email / SMS > Tests', title: 'One test card, with a question and a read day',
        text: 'Ad tests and email A/B tests now share one card: what the test asks, where it runs, whether it is Running, Ready to read or Read, each version side by side with a trophy on the winner, and the call in plain words.',
        bullets: [
          ['Highlight winners by.', 'Pick the measure every test is called on: ROAS, cost per sale or CTR for ads, sales per recipient or a rate for email.'],
          ['Honest calls.', 'A winner needs a gap that is very unlikely to be chance and, on money, a lead of 10% or more. Until then the card says Leading, not sure yet, and about how many more orders would settle it.'],
          ['Too early is said.', 'An ad test is not read before the two ads it compares have each spent twice the goal cost per sale and the test has run 3 days.'],
          ['Named tests.', 'Our team can name any ad set, ad group or campaign as a test, write the question it answers and the day to read it, and write down what it showed.'],
        ],
        link: { line: 'creative', tab: 'tests' } },
      { id: 'ads-over-time', tag: 'Improved', where: 'Ads > Overview, Meta, Google and TikTok', title: 'Ads charts can show the last 90 days or 12 months',
        text: 'The spend and sales charts on Ads have the same Over time choice as Home and Store: match the dates at the top, or look back 90 days or 12 months by day, week or month. Your pick is kept.' },
      { id: 'best-sends-ads', tag: 'New', who: 'team', where: 'All brands > Best sends and ads', title: 'The best ads and emails across every brand, as pictures',
        text: 'The 12 Meta ads and the 8 email or text sends that sold the most across every brand, last 7 or 30 days, each shown as it looked. Press one to open it in its brand.',
        link: { line: 'all-brands', tab: 'best' } },
      { id: 'list-growth', tag: 'New', where: 'Email / SMS > List growth', title: 'See where new subscribers come from, and how each sign-up form does',
        text: 'Who joined email or texts each day, split by how they joined: sign-up forms, checkout, imports or another app. Under it, every Klaviyo sign-up form with its views, sign-ups and sign-up rate.',
        link: { line: 'email', tab: 'growth' } },
      { id: 'together-amazon', tag: 'Improved', where: 'Store > Products > Bought together', title: 'Bought together counts Amazon orders too',
        text: 'Amazon orders now count beside online store orders. An Amazon item joins its store product when the SKU or name matches, so one product is one row. An item sold only on Amazon shows with (Amazon) after its name.',
        link: { line: 'store', tab: 'products' } },
      { id: 'card-habits', tag: 'Improved', where: 'Every page', title: 'Every card says what it shows, and how it is worked out',
        text: 'Cards now carry a short sentence under the title, and the ones with worked out numbers have a How it’s calculated fold at the foot that also says the limits.',
        bullets: [
          ['Change pills.', 'A number with a change says what it is compared with, like Up 12% vs $14K the period before. A rate, like repeat rate on a Home card, moves in points.'],
          ['Shaded tables.', 'Ranking tables shade each number by rank in its column, darker is better. For a cost, the lowest is darkest. Zeros and blanks stay plain.'],
          ['Over time.', 'Home and Store > Sales by day have their own window: Match the dates, Last 90 days or Last 12 months, by day, week or month. Your pick is saved on this device.'],
        ],
        link: { line: 'store', tab: 'sales' } },
      { id: 'creative-all-platforms', tag: 'New', where: 'Creative', title: 'Creative covers every ad platform',
        text: 'Creative now reads like Email / SMS: it opens on an Overview, and Meta, Google and TikTok sit side by side. Sales are Triple Whale’s credit for each ad.',
        bullets: [
          ['Overview.', 'Spend and sales by platform with the change on the period before, the best ads on any platform, what is wearing out and the tests running.'],
          ['What works.', 'Every ad on every platform, with a chip per platform, Tiles or List, and the list shaded by rank.'],
          ['Themes.', 'Ads grouped by angle, format or hook, with spend, sales and ROAS per group. Click a group to see its ads.'],
          ['Wearing out.', 'Ads whose CTR fell 20% or more while frequency rose, each with a plain reason and the fix.'],
          ['Tests.', 'Every ad set, ad group or campaign named as a test, its ads side by side and the leader marked once it has 3 sales.'],
        ],
        link: { line: 'creative', tab: 'overview' } },
      { id: 'email-themes', tag: 'New', where: 'Email / SMS', title: 'Themes, health and tests',
        text: 'Email / SMS has three new tabs after Flows. They read each send from Klaviyo, and sales are Klaviyo’s credit for each send.',
        bullets: [
          ['Themes.', 'Sends grouped by offer (free gift, buy one get one, % off and more) or by angle, with open rate, click rate, sales per recipient and sales, the change on the period before, and a line per group over time. Click a group to see its campaigns. Also the subject lines opened most, and which days and hours sell best.'],
          ['Health.', 'One score out of 100 for opens, clicks, bounces, unsubscribes and spam complaints, each graded Excellent, Good, Fair or Poor with its line written under it, the score by week, and any campaign or flow with a Fair or Poor result.'],
          ['Tests.', 'Every campaign A/B test, its versions side by side and the winner by sales per recipient, or "too early to call" when too few people got it.'],
        ],
        link: { line: 'email', tab: 'themes' } },
      { id: 'store-offers', tag: 'New', where: 'Store', title: 'Offers and bought together',
        text: 'Store has two new tabs. They read every paying order in Triple Whale, with its discount and what was in it.',
        bullets: [
          ['Offers.', 'How much of your sales had a discount and how deep, after an ad or email click against all store sales, by week, and by code with the sale it ran with.'],
          ['Bought together.', 'The products people buy in one order, the AOV of those orders, and what is added most alongside any product you pick. By product or by product type.'],
        ],
        link: { line: 'store', tab: 'offers' } },
      { id: 'customers-lifecycle', tag: 'New', where: 'Customers', title: 'Lifecycle, retention, what they buy next and groups',
        text: 'Customers has new views after the Overview, now in Repeat buyers, What they buy next and Groups. They read every paying order in Triple Whale’s order history, and say how each order started: an ad click, an email or SMS click, or no click.',
        bullets: [
          ['Lifecycle.', 'Orders split into first, second and third or more, solid when an ad or email click came first and striped when not. Then look closer at first-time customers, returning customers, time between orders and winbacks.'],
          ['Retention.', 'How many first-time buyers order again by each week, with 1, 3, 6 and 12 months marked, and a shaded table by the month they first bought.'],
          ['What they buy next.', 'What people buy first, second and third. Pick a first product to see what those who came back bought next.'],
          ['Groups.', 'Every customer in one plain group, like Best customers or Slipping away, with the change on the period before and who moved in and out.'],
        ],
        link: { line: 'customers', tab: 'repeat' } },
      { id: 'whats-new', menu: true, tag: 'New', where: 'Profile menu > What’s new', title: 'This page',
        text: 'Every change worth knowing about, by date, with a link to the page it lives on. A dot on the profile menu means something new landed since your last visit.',
        link: { line: 'whats-new', tab: 'index' } },
      { id: 'pacing', tag: 'New', who: 'team', where: 'Agency > All brands > Pacing', title: 'Is each brand ahead of last year this month',
        text: 'Pacing puts every brand on one list, most behind first: online store sales so far this month against the same day last year, and where the month is headed.',
        bullets: [
          ['Last year or last month.', 'A switch at the top compares with last month instead.'],
          ['Filter by status.', 'Behind more than 10%, within 10%, ahead, or no year to compare with.'],
          ['One tap to the brand.', 'A row opens that brand’s Plan > Pace.'],
        ],
        link: { line: 'all-brands', tab: 'pacing' } },
      { id: 'ai-pictures', tag: 'New', small: true, who: 'team', where: 'Agency > Production', title: 'AI pictures on production cards',
        text: 'A card can say where its picture comes from: a real photo or an AI scene. AI scenes go through our check, then the client, and their approval is saved with who and when.',
        link: { line: 'production', tab: 'index' } },
      { id: 'tab-fade', tag: 'Improved', small: true, where: 'Phones', title: 'Tabs that run off the screen fade at the edge',
        text: 'On a phone, a row of tabs too wide for the screen now fades on the side that has more, so you know to swipe for the rest.' },
    ],
  },
  {
    date: '2026-12-09',
    title: 'Reports in the app, and the buying check-in',
    items: [
      { id: 'daily-in-app', tag: 'New', where: 'Reports > Daily', title: 'The daily report opens inside ' + APP_NAME,
        text: 'The daily report now lives in the app, next to weekly and monthly. The button on the daily Slack post opens it here.',
        bullets: [
          ['What it holds.', 'Sales, spend and MER against goal, with a row per platform.'],
          ['Fits a phone.', 'Money in the table is in whole dollars so a column never wraps.'],
        ],
        link: { line: 'reports', tab: 'daily' } },
      { id: 'checkin', tag: 'New', who: 'owner', where: 'Agency > Buying check-in', title: 'One page for ad calls',
        text: 'One brand at a time: store MER against the floor, the funnel and its weakest step, and the budget moves and ads to turn off, each with Yes and No.',
        bullets: [
          ['Morning and afternoon.', 'The morning reads yesterday, the afternoon reads today.'],
          ['Creative tab.', 'The ads to look at sit on their own tab.'],
        ],
        link: { line: 'checkin', tab: 'index' } },
      { id: 'morning', tag: 'New', who: 'owner', where: 'Agency > Morning report', title: 'The 5am and 4pm read of every brand',
        text: 'Yesterday, this week and this month against goal for every brand, and the red flags to take on or hand off.',
        bullets: [
          ['Send the daily.', 'Each brand card can send its client daily from the same screen.'],
          ['Open anything.', 'A brand opens its real Ads > Meta page, and charts show the numbers when you hover.'],
        ],
        link: { line: 'morning', tab: 'index' } },
    ],
  },
  {
    date: '2026-12-07',
    title: 'A calmer top bar and Requests',
    items: [
      { id: 'topbar', tag: 'Improved', where: 'Top bar', title: 'One thin row of controls',
        text: 'The top bar is one row: the brand, the dates, a Compare switch, Refresh and a menu for the rest.',
        bullets: [
          ['A short date menu.', 'One click picks a range. Pick dates opens the calendar.'],
          ['Compare in one tap.', 'The switch compares with whatever you picked last.'],
        ] },
      { id: 'requests', tag: 'New', where: 'Requests', title: 'Every ask between the team and the brand in one place',
        text: 'Approvals, questions and requests for one brand, each with the conversation under it. Brands read and answer their own here.',
        link: { line: 'requests', tab: 'index' } },
      { id: 'client-new-app', tag: 'New', where: 'Sign in', title: 'Brand logins open the new app',
        text: 'Every brand login now lands in the new look, on its own brand: Home, Ads, Creative, Store, Email and SMS, Customers, Plan, Reports and Changes.' },
      { id: 'tour', tag: 'New', where: 'Profile menu', title: 'A short welcome tour',
        text: 'Your first visit in the new look shows you around. Show the tour again, in the profile menu, plays it again.',
        small: true },
      { id: 'whole-goal', tag: 'New', where: 'Plan > Overview', title: 'A whole business goal',
        text: 'Plan can hold a goal for the whole business, not only the store.',
        small: true, link: { line: 'plan', tab: 'pace' } },
      { id: 'mer-defs', tag: 'Improved', where: 'Brand settings', title: 'Clear MER definitions',
        text: 'One Store MER break-even per brand, the channels that count in MER, plus POAS, fully loaded MER and new customer MER.',
        small: true, link: { line: 'settings', tab: 'index' } },
      { id: 'never-blank', tag: 'Fixed', where: 'Every page', title: 'Pages never go blank between loads',
        text: 'A page stays on screen while the next one loads, then swaps in one step.',
        small: true },
      { id: 'bell-off', tag: 'Fixed', where: 'Bell', title: 'Every bell row has a way off',
        text: 'Mark a row done or hide it for today. On a phone the count sits on the bell’s corner.',
        small: true, link: { line: 'notifications', tab: 'index' } },
      { id: 'store-fast', tag: 'Improved', where: 'Store', title: 'Store numbers load faster',
        text: 'Store pages open faster, with the same numbers.',
        small: true, link: { line: 'store', tab: 'sales' } },
      { id: 'production-board', tag: 'New', who: 'team', where: 'Agency > Production', title: 'Production replaces Asana and Frame',
        text: 'Cards, briefs, files and review all live in ' + APP_NAME + '. Drag a card and it follows the pointer; alerts land in the bell.',
        small: true, link: { line: 'production', tab: 'index' } },
    ],
  },
  {
    date: '2026-12-06',
    title: 'The new look for everyone',
    items: [
      { id: 'new-look', tag: 'New', where: 'Every page', title: 'The new look is the default',
        text: 'Every page now opens in the new look, in light or dark. Each page answers one question first, then shows the numbers behind it.',
        bullets: [
          ['Plain names.', 'More than a hundred card titles were renamed to plain words.'],
          ['Your theme.', 'Pick light, dark or system in the profile menu.'],
        ],
        link: { line: 'home', tab: 'index' } },
      { id: 'meta-tree', tag: 'Improved', where: 'Ads > Meta', title: 'Meta opens on your campaigns',
        text: 'Ads > Meta starts on the campaigns, ad sets and ads tree, so the work is the first thing you see.',
        bullets: [
          ['Google too.', 'Google ad groups and ads now sit in the same kind of tree.'],
          ['Credit per campaign.', 'Google campaigns show Triple Whale’s credit, with ROAS by campaign type as a chart.'],
        ],
        link: { line: 'ads', tab: 'meta' } },
      { id: 'automations', tag: 'New', who: 'team', where: 'Agency > Automations', title: 'Automations',
        text: 'Ready-made automations to switch on, your own written as one sentence, and a builder that drafts one from plain words.',
        link: { line: 'automations', tab: 'index' } },
      { id: 'made-by-us', tag: 'New', where: 'Files', title: 'A Made by us tab',
        text: 'Every file uploaded to the brand’s production cards, in one place.',
        small: true, link: { line: 'files', tab: 'index' } },
      { id: 'categories', tag: 'New', where: 'Store > Products', title: 'Your own product categories',
        text: 'Each brand can group its products into its own categories.',
        small: true, link: { line: 'store', tab: 'products' } },
      { id: 'sign-in', tag: 'Improved', where: 'Sign in', title: 'A new sign in page',
        text: 'The sign in page shows what the app does before you are in.',
        small: true },
      { id: 'domain', tag: 'Improved', where: 'Sign in', title: APP_NAME + ' has its own address',
        text: 'The app now lives at mobiuslocus.com. Old links send you to the new address.',
        small: true },
      { id: 'notify-areas', tag: 'New', who: 'team', where: 'Notifications > Settings', title: 'Choose what reaches you',
        text: 'Pick by area (Production, Tasks, Calendar) what shows in the app and what goes to Slack.',
        small: true, link: { line: 'notifications', tab: 'settings' } },
    ],
  },
  {
    date: '2026-12-02',
    title: 'Your own store numbers',
    items: [
      { id: 'online-store', tag: 'Improved', where: 'Home', title: 'Online store sales, read from Shopify',
        text: 'Store sales, orders, new customers and Store MER now come from the online store itself. Triple Whale still decides which ad gets credit.',
        bullets: [
          ['Store MER.', 'Online store sales over all ad spend, the same number on every page.'],
          ['Net profit.', 'Home has a net profit tile, and says why when it cannot be worked out.'],
        ],
        link: { line: 'home', tab: 'index' } },
      { id: 'orders', tag: 'New', where: 'Ads > Orders', title: 'See the clicks behind every order',
        text: 'Each order shows which ad or channel got the credit and the clicks that came before it.',
        bullets: [
          ['All channels.', 'One table of every source, paid and unpaid, on the Ads Overview.'],
          ['More platforms.', 'Snapchat and Pinterest show up as paid rows.'],
        ],
        link: { line: 'ads', tab: 'orders' } },
      { id: 'overlap', tag: 'New', where: 'Ads > Who got credit', title: 'Which channels the same buyers touched',
        text: 'A picture of how many buyers came through more than one channel, with the most common paths ranked under it.',
        link: { line: 'ads', tab: 'orders' } },
      { id: 'fatigue', tag: 'New', where: 'Creative > What works', title: 'Ads wearing out',
        text: 'Every ad with $50 or more of spend is watched, and the ones wearing out are listed to refresh.',
        small: true, link: { line: 'creative', tab: 'what-works' } },
      { id: 'video-play', tag: 'Improved', where: 'Reports and Home', title: 'Video ads play in place',
        text: 'Press a video ad and it plays where it sits.',
        small: true, link: { line: 'reports', tab: 'weekly' } },
      { id: 'meta-by-hand', tag: 'New', who: 'team', where: 'Ads > Meta', title: 'Turn a row on or off and set its budget',
        text: 'Any Meta campaign or ad set can be switched or budgeted from its row. Every change lands in Changes with Undo.',
        small: true, link: { line: 'ads', tab: 'meta' } },
    ],
  },
  {
    date: '2026-11-26',
    title: 'Costs, goals and reports',
    items: [
      { id: 'costs', tag: 'New', where: 'Brand settings', title: 'Your real costs',
        text: 'A brand can set its own shipping and product cost rules and its fixed costs, so profit is after costs.',
        bullets: [
          ['Fixed costs.', 'Daily, weekly, quarterly, yearly or custom line items, one total on every page.'],
          ['Profit after costs.', 'Plan > Profit uses the same numbers.'],
        ],
        link: { line: 'settings', tab: 'index' } },
      { id: 'no-goal', tag: 'Fixed', where: 'Plan > Overview', title: 'No goal set says so',
        text: 'A month with no goal reads No goal set, instead of borrowing last month’s goal.',
        small: true, link: { line: 'plan', tab: 'pace' } },
      { id: 'summary', tag: 'Improved', where: 'Reports', title: 'A summary written after the call',
        text: 'Brand reports carry a short summary, written after the call and approved before it is sent.',
        small: true, link: { line: 'reports', tab: 'weekly' } },
      { id: 'reach-you', tag: 'New', where: 'Profile', title: 'How things reach you',
        text: 'The first sign in asks once how you want to hear about things. Change it any time in your profile.',
        small: true, link: { line: 'profile', tab: 'index' } },
    ],
  },
];

/* ---------- who sees what ---------- */
/** A client login, or the owner seeing the app as a client. */
export const isClientView = v => !!v && (v.role === 'client' || !!v.asClient);
/** Can this viewer see this item? */

/* The pictures, by item id. w and h are the file's pixels (tests/whatsnew.mjs checks them); alt says what is shown.
   phone: a narrow phone picture, drawn smaller. Retake with: node tools/whatsnew-shots.mjs <id> */
export const PICS = {
  'checkin-calls': { w: 1600, h: 1200, alt: 'Campaigns that need a call: each row with budget, spend, sales and CPA, a call like Raise 20%, and Yes, No and See why.' },
  'pacing': { w: 1600, h: 1200, alt: 'December pacing: one row per brand, most behind first, each with a percent against last year and a bar.' },
  'creative-best': { w: 1600, h: 956, alt: 'Best ads videos: three ad cards, each with sales, cost per sale, ROAS, spend and a Download button.' },
  'customers-flow': { w: 1600, h: 1094, alt: 'Flow chart: first products on the left, bands running to second and third orders on the right.' },
  'repeat-color': { w: 1600, h: 733, alt: 'Orders by order number as one orange bar: 117 first orders, then second and third orders in deeper shades.' },
  'plain-titles': { w: 780, h: 1320, phone: true, alt: 'A phone showing the Store sales page with its plain title and a slimmer top bar.' },
  'tab-cuts': { w: 1600, h: 376, alt: 'The Customers page title with four tabs: Overview, Repeat buyers, What they buy next and Groups.' },
  'menu-v2': { w: 576, h: 1280, phone: true, alt: 'The side menu with Home on top, then the Numbers group and the Work group.' },
  'home-one-card': { w: 1600, h: 1129, alt: 'The Home card with store sales, ad spend, MER and cost per new customer above a daily bar chart.' },
  'backoffice': { w: 1600, h: 914, alt: 'Back office with the Errors list, each error with times, who and when, and the Uptime card under it.' },
  'alerts-deck': { w: 1600, h: 1200, alt: 'Your automations: each rule written as a sentence, with what it last did and an on or off switch.' },
  'tests-card': { w: 1600, h: 902, alt: 'A test card for Hook A vs B with its question, a Ready to read pill and the spend and sales of each side.' },
  'ads-over-time': { w: 1600, h: 960, alt: 'Ad sales by channel, by day: one line for Meta and one for Google Ads over the last week.' },
  'list-growth': { w: 1600, h: 813, alt: 'New email subscribers by day as stacked bars, split by sign-up forms, checkout, other apps and imports.' },
  'together-amazon': { w: 1600, h: 1200, alt: 'Most bought together: pairs of products with a bar for how many orders had both.' },
  'card-habits': { w: 1600, h: 735, alt: 'The Sales with a discount card with its one line answer at the top and its dates in the corner.' },
  'creative-all-platforms': { w: 1600, h: 1200, alt: 'Creative overview with spend by platform, Meta and Google, and the best ads from any platform in one list.' },
  'email-themes': { w: 1600, h: 625, alt: 'Sends by offer: a table of offers with recipients, open rate, click rate and sales per send.' },
  'store-offers': { w: 1600, h: 1046, alt: 'Discount depth: bars for full price and each discount size, then a table of sales at each depth.' },
  'customers-lifecycle': { w: 1600, h: 1200, alt: 'The come-back curve: 10% of first-time buyers order again within a month, 29% within 12 months.' },
  'daily-in-app': { w: 1600, h: 790, alt: 'The daily report in the app: week to date and month so far, each with sales, spend, MER and cost per new customer.' },
  'checkin': { w: 1600, h: 867, alt: 'Buying check-in: today so far against a normal day, then each campaign budget with how much is spent.' },
  'morning': { w: 1040, h: 762, alt: 'One brand in the morning report: MER today, this week and this month, with how much of the budget is spent.' },
};
for (const r of RELEASES) for (const i of r.items) if (PICS[i.id]) i.img = { ...PICS[i.id], date: r.date };

/** The address of an item's picture in one theme ('light' | 'dark'). The size rides along so a retake is not cached. */
export const picUrl = (it, theme) => it.img
  ? new URL(`./img/whatsnew/${it.img.date}-${it.id}-${theme === 'dark' ? 'dark' : 'light'}.webp?v=${it.img.w}x${it.img.h}`, import.meta.url).href
  : null;

export function canSeeItem(item, viewer) {
  const who = (item && item.who) || 'all';
  if (who === 'all') return true;
  if (isClientView(viewer)) return false;
  return who === 'team' || (viewer && viewer.role === 'owner');
}
/** The releases this viewer sees: hidden items left out, releases with nothing left dropped. Newest first. */
export function releasesFor(viewer, list = RELEASES) {
  return list.map(r => ({ ...r, items: r.items.filter(i => canSeeItem(i, viewer)) })).filter(r => r.items.length);
}

/* ---------- links ---------- */
/** Where an item's link goes for this person, or null when they cannot open that page (or it is this page). */
export function linkFor(item, { route, s } = {}) {
  s = s || {};
  const l = item && item.link;
  if (!l || l.line === 'whats-new') return null;
  const line = lineOf(l.line, s.brand || null);
  if (!line || !canOpen(line, s.role)) return null;
  const tab = l.tab && l.tab !== 'index' ? l.tab : (line.tabs && line.tabs.length > 1 ? line.tabs[0].id : '');
  if (line.view === 'agency') return '#/agency/all/' + line.id + (tab ? '/' + tab : '');
  const slug = (route && route.brand && route.brand !== 'all' ? route.brand : null) || (s.brand && s.brand.slug) || ((s.brands || [])[0] || {}).slug || 'all';
  return '#/brand/' + encodeURIComponent(slug) + '/' + line.id + (tab ? '/' + tab : '');
}

/** The words on an item's link: the page's own name ('Ads > Meta', 'Home'), from the menu. */
export function linkLabel(item, brand = null) {
  const l = item && item.link;
  const line = l ? lineOf(l.line, brand) : null;
  if (!line) return '';
  const tab = (line.tabs || []).find(t => t.id === l.tab);
  return line.label + (tab && line.tabs.length > 1 && tab.label !== line.label ? ' > ' + tab.label : '');
}

/* ---------- the unread dot ---------- */
export const SEEN_KEY = 'lx6_whatsnew_seen';
/** The newest release date this viewer can see, or null. */
export const latestFor = (viewer, list = RELEASES) => { const r = releasesFor(viewer, list); return r.length ? r[0].date : null; };
/** Something newer than the last visit? Never visited counts as unread. */
export const isUnread = (latest, seen) => !!latest && (!seen || latest > seen);
const store = s => { try { return s || globalThis.localStorage || null; } catch { return null; } };
export function readSeen(s) { try { return store(s) ? store(s).getItem(SEEN_KEY) : null; } catch { return null; } }
export function markSeen(date, s) { try { if (date && store(s) && !(readSeen(s) >= date)) store(s).setItem(SEEN_KEY, date); } catch {} }
/** The dot on the profile menu line: unread for this viewer, read from localStorage (missing storage = no dot). */
export function hasNew(viewer, s, list = RELEASES) {
  try { if (!store(s)) return false; } catch { return false; }
  return isUnread(latestFor(viewer, list), readSeen(s));
}

/* ---------- words ---------- */
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** '2026-12-10' -> 'Dec 10' (the year only when it is not this release's year: 'Dec 10, 2026' with { year: true }). */
export function dateWords(ymd, { year = false } = {}) {
  const [y, m, d] = String(ymd || '').split('-').map(Number);
  if (!y || !m || !d) return '';
  return MONTHS[m - 1] + ' ' + d + (year ? ', ' + y : '');
}
