# Hiro audit notes (app.hiroanalytics.com, Lucky Golf account, 2026-12-08)

Built on Retool (iframe). Read by screenshot only. URL pattern: /rr/app/page/<slug> (home, campaign-overview).

## Sidebar map (37 pages)
- Home
- Campaigns: Overview, Campaign Deep Dive, Campaign Creatives, Campaign Tags, Subject Lines, Campaign Message Timing
- Flows: Overview, Flow Deep Dive, Flow Comparison, Flow Creatives, Flow Map, Flow Journeys (Beta)
- List Growth: Subscriber Trends, Form Performance, Subscriber Value, Subscriber Retention, Segment Analysis, Segment Growth, Segment Performance
- Store: Orders, Offers & Discounts, Landing Pages (Beta)
- Lifecycle: First-Time Customers, Returning Customers, By Purchase Stage, Time Between Orders, Winbacks, RFM
- Cohorts: Subscriber to First Purchase, Repeat Purchase Rate, Retention by Product, Product Paths, LTV
- Agency (single page)
- Reporting: Report Generator, Custom Dashboard, Slack Notifications, Export Data, Tracked Metrics, A/B Tests, Deliverability
- Bottom: Account switcher dropdown (client), "Data Up to Date" green pill + refresh icon + gear, Manage Account (profile)
- Profile menu: What's new, Client Updates >, Account Settings, Client Settings, Change Password (external), Documentation/FAQ, Back to Hiro 1.0, Log Out

## Shell / chrome
- Sidebar expanded: icon + label, chevron groups expand inline (accordion; sub-items indented, Beta pill on some).
- Collapse button top right of sidebar -> icon rail (~36px). Hover an icon -> flyout card with GROUP NAME in small caps + all sub-pages as links. Single pages (Home, Agency) no flyout.
- Top bar: Client name | breadcrumb (icon Campaigns > Overview) | "Default" view chip (Views popover: "Pick how this page lays out its cards", Default / Hiro 1.0, star one to load by default on every client) | 4 global controls right-aligned, each a two-line button (label bold, value small under it):
  1. Primary metric: Placed Order (Shopify) / Placed Order - Order Date Attribution ("attributed revenue counted on the order day") / Placed Order - Platform Reported ("pre-aggregated, direct from platform"), each with (i).
  2. Date: 2-month calendar + preset list (Last 7/30/90/365, This Month, Last Month, Current Quarter, Last Quarter, This Year, Last Year, All Time, saved group "BFCM" >, Custom date range). Shows dates under label.
  3. Comparison: Previous Period / Month / Quarter / Year, Same Days Last Year, BFCM >, Custom Comparison; YoY toggle switch at top.
  4. Over Time Charts window (separate from KPI range!): Trailing 12 Months, Last 30/90 Days, Previous 3/6/12 Months, Match Current, Custom Period; Granularity segmented: Auto / Day / Week / Month.
  + far right: width toggle (<->) icon.
- Loading: skeleton blocks inside each card + a plain status line under the card title ("Updating campaign performance...").

## Card pattern (used everywhere)
Card title -> optional sub-line ("60 campaigns sent") -> 2-3 big KPIs in a row (label, big number, green/red delta pill with arrow, "vs. $14K custom comparison" line) -> combo chart (bars + gold line on 2nd axis, trailing 12 mo, legend under) -> compact breakdown table (Channel: Email/SMS rows with delta pills).
Hover tooltip: month title, each series with colored dot, label, value stacked.
Colors: green bars (campaign), blue bars (flow), gold line (rate), gray (unattributed), orange-red negatives.

## Home
Cards (2-col on wide, 1-col narrow): Attributed Revenue (attributed, total store, % attributed; stacked attributed vs unattributed + % line) | Attributed Revenue by Message Type (campaign vs flow stacked) | Campaign Performance (revenue, deliveries; table Email/SMS: sent, deliveries, revenue) | Flow Performance | Email Subscriber Growth (net, subscribes, unsubscribes; green up bars/red down bars + net line) | SMS Subscriber Growth | Form Performance (views, submits, submit rate, trend area chart, per-form table w/ form logo) | Attributed Revenue by Lifecycle (first-time vs repeat revenue stacked; table: attributed first-time orders, repeat orders, % first-time orders attributed, % repeat orders attributed, time between attributed orders, attributed 1st->2nd purchases, attributed winback orders 90D+).

## Campaigns > Overview
Email Campaign Performance (revenue, deliveries, RPR + chart), SMS Campaign Performance, Email Campaign Engagement (table metric/current/previous: open, click, bounce, unsub rate; dropdown picks which metric the chart shows), SMS Campaign Engagement.

## Campaigns > Campaign Deep Dive (slug campaign-breakdown)
- Filter bar card (collapsible): "Campaign Filters" + Presets dropdown + "Save page settings"; channel segmented counts (All 67 / email 60 / sms 7). Expanded: Summary fields (draggable chips), Minimum recipients slider, Percentile filter (Bottom 20% / 20-40 / 40-60 / 60-80 / Top 20% "by" Revenue Per Recipient dropdown), Include/Exclude keywords, Include/Exclude tags.
- Tabs: Current | Previous (same page for the comparison period).
- Campaign Summary card: 4 KPIs w/ delta pills; toggle icon KPI view <-> table view (Metric / Current / Previous).
- Current Period Campaigns: "Table metrics" = removable, drag-to-reorder chips that define columns; Export copy; list/tile toggle. List: checkbox, name, A/B badge with expand chevron (variants), channel icon, send date sortable, HEATMAP-shaded metric cells (darker green = better within column).
- Tile view: email creative thumbnail, name, date, AI tags, mini metric tiles; "Show full height" toggle; Sort by + Asc/Desc.
- Row click -> right side DRAWER (half width, expand-to-full icon, X): title, date, channel; tabs Creative | Clicks by Link; Audiences (12) popover (Included / Excluded segment chips); subject + preview; AI label row: CATEGORY (Holiday) ANGLE (Collection Highlight) OFFER (% Off) MOMENT (BFCM) + "AI" badge + "Wrong label? Correct it in Campaign Tags."; "Show Click Map" toggle; full email render.

## Campaigns > Campaign Creatives
Gallery of every email creative. Column-count slider (4 columns), Show stats toggle, Show full height toggle, Sort by, Download (69) button, Export copy. AI tag chips on each card. A/B variants shown as Variant A / B.

## Campaigns > Campaign Tags
- Tag Campaigns table: checkbox, campaign, sent, channel, manual "+ Tag", "Hiro AI labels" (e.g. Holiday . Product Highlight . % Off . BFCM) with pencil to correct, revenue. Select rows -> bulk bar: Tag N selected / Remove tag / Edit labels / Clear.
- Group Summary: Group by dropdown = Tags (Klaviyo + Manual) / Klaviyo only / Manual only / Hiro AI tags: Category, Angle, Offer, Moment. Table per group: campaigns, recipients, open rate, click rate, rev/recipient, rev/campaign, revenue (delta pills). Toggle to "Show summary over time": multi-line chart, one line per group (chips pick groups), Metric dropdown.
- Click a group -> "Campaigns in <group>" table below.
=> Offer-type performance: Free Gift 21 campaigns $11.6K, BOGO 16 $7.6K, % Off 12 $5.4K, Bundle Pricing 5, Early Access 3.

## Campaigns > Subject Lines
Table: subject line + preview text, recipients, open rate (sorted), campaign + send time. Keyword filter chips, "Group Top X Messages" toggle.

## Campaigns > Campaign Message Timing (slug campaign-timing)
Toggle Day of Week | Hour of Day; Static | Recipient Time. Table by day: messages, recipients, open rate, click rate, rev/recipient, conversion rate; every cell has a pill = % above/below the average. Total/Average row. Below: "Campaign Messages Included" table with download icon. (i) tooltip on title; plain sentence under title explains what is excluded.

## Flows > Overview (flow-overview)
Same as campaign overview: Email Flow Performance ("19 flows with activity"; revenue, deliveries, RPR), SMS Flow Performance, Email Flow Engagement (table + metric dropdown chart), SMS Flow Engagement.

## Flows > Flow Deep Dive (flow-breakdown)
IN-PAGE TABS: Overview | Single Flow Breakdown.
- Overview: Flow Filters (search flows/keywords, status dropdown, Metrics chips, exclude keyword); Flow Summary table (metric/current/previous; tiny chart icon on a row = which metric the chart below shows); Flow Breakdown table (Current|Previous segmented; toggles "Show comparison", "Show previous"; sortable; download icon; Export copy).
- Click a flow row -> jumps to Single Flow Breakdown tab: "Flow Performance . Klaviyo", flow picker dropdown, All/email counts, Metrics chips, KPI row ("new vs previous" pill when no prior data), chart; Flow Message Breakdown (each email in the flow; list/tile toggle; show comparison); "Products Purchased from <flow>": tabs All | First-time customers | Returning customers; Group Rows By Product ID / Title / Variant / SKU (each with (i)); message dropdown; "Show flow contribution" toggle; strip "Orders 15  Line revenue $3,825.70  Units 43"; table product, line items, orders, % of orders, qty, line revenue, % of line revenue.

## Flows > Flow Comparison
"Compare Group #1 from the current period to Group #2 from the previous period." Two multi-select flow pickers + status. Tables: Total / Email / SMS Performance with Group #1, Group #2, Difference, Change pill. Then each group's flow list.

## Flows > Flow Creatives
Same gallery as Campaign Creatives (column slider, show stats, full height, sort by revenue, Download (49)).

## Flows > Flow Map
Canvas: every flow drawn as a vertical diagram side by side (Start pill -> Trigger -> delay chip "30 minutes" -> message node card w/ subject + 4 metric tiles Delivered / Open rate / Click rate / Revenue -> delay -> ... -> End). "Drag to pan . Ctrl+Scroll to zoom", zoom -/+ %, fit, reset. Search flows, "36 flows . 475 total actions", Show archived toggle, Refresh images, Export HTML. Status badges DRAFT / METRIC. External-link icon to open in Klaviyo.

## Flows > Flow Journeys (Beta)
Tabs Pre-Purchase | Post-Purchase, "Updated daily". Lucky = "Still Collecting: The first journey build for this brand hasn't landed yet. It can take up to 24 hours after collection starts." (blue info banner). Need What's New entry to see what it looks like.

## List Growth > Subscriber Trends (list-growth)
Filters bar (Subscription Filters, presets). IN-PAGE TABS: Overview | Subscribe Sources | Unsubscribe Sources | Unsubscribes by Purchaser | Profile Property.
- Overview: Email Subscriber Growth (net, subscribes, unsubscribes; diverging bars + net line; dropdown Growth), Email Subscribes by Source table (source, detail = form name, current w/ "new" pill), SMS same.
- Subscribe Sources: Group By dropdown; stacked bars by source over time.
- Unsubscribes by Purchaser: "See how many past purchasers unsubscribed vs subscribers who had never purchased." Purchaser unsub 588, non-purchaser 9,424, % purchaser 5.9%.
- Profile Property: subscribers by profile property.

## List Growth > Form Performance
Filters w/ provider tabs (All 5 / Klaviyo 0 / Alia 5). Form Summary (views, submits, submit rate; gray views bars + green submits cap + rate line). Form Breakdown table (expandable rows, form icon, first view, views, email submits, SMS submits, total, submit rate, Total row). Form Submit Rate Comparison: chips to pick forms -> line per form.

## List Growth > Subscriber Value  *** great page
Subtitle: "What a subscriber is worth: how much the average person on your email list spends with your store over a year, and how much of that revenue is email-attributed." Channel dropdown (Email/SMS).
KPIs: 12-Month Subscriber Value $2.04 per subscriber; Email-Attributed Contribution $0.89 (44% of value); Unsubscribes 4,155; Annual Spend of Unsubscribes $8,238.
Table by Subscriber Lifecycle Group: Buyer last order <3mo / 3-12mo / >12mo; Non-buyer subscriber age <1mo / 1-3 / 3-12 / >12: on the list, share of list, 12-mo value, email-attributed, unsubscribes, annual spend.
Expandable "How it's calculated": plain paragraph + "Limitations of this analysis" bullet list (honest caveats).

## List Growth > Subscriber Retention  *** great page
"How Long Subscribers Stay" - "Of the people who subscribed to email in the months picked, the share still subscribed each month after they joined." KPIs still subscribed after 1 / 12 / 18 months. Survival area curve with dashed vertical markers at 1 month, 3m, 6m, 12m. Subscribe Month dropdown (Last 18 complete months), Email|SMS.
"By Subscribe Month" cohort table: heatmap green cells after 1/3/6/12/18 months, dash where not yet reached; table/chart toggle.

## List Growth > Segment Analysis / Segment Growth / Segment Performance
- Segment Analysis: needs a Klaviyo CSV upload; page is a numbered how-to with a screenshot of the exact Klaviyo settings (good onboarding empty state).
- Segment Growth: Segments table (created, added, removed, total members, "new" pills), All|Starred toggle; click a row -> its member-count line chart below.
- Segment Performance: empty state "Segments must be tracked here (link to settings) before they are available".

## Store > Orders
Filter card (collapsible) = the most powerful filter UI: ORDER FILTERS w/ "Logic Between Order Filters AND|OR"; each field (Products, Variants, SKUs, Product Tags, Product Types, Collections, Order Sources, Order Tags) has Include|Exclude and Any|All mini-toggles; Discount Any|With discount|No discount; Purchase Number range slider. ATTRIBUTION FILTERS (platforms, campaigns, flows, flow messages; Date Range By Order Date | Attribution Date). SEGMENTS. "Advanced filters" toggle, Clear all filters, Apply filters (green). Presets + Save page settings.
4 KPI tiles: Total Order Revenue (1,086 orders), Filtered Orders, Filtered Order Revenue ($170 AOV), Filtered Percent (share of total).
Top Products card with segmented: Top Products | Top Product Types | Cart Combos. Group Rows By Product ID / Title / Variant / SKU; keyword include/exclude; table orders, qty, revenue, % of table revenue.
Cart Combos: "Orders with 2+ distinct product titles, grouped by the sorted product-title combination" -> Combined items, orders, items in order, revenue, AOV. Also "By Product Type".
(Lucky: Carver 02 + Eclipse Mallet + Mallet Cover = 49 orders $13.2K AOV $268.)

## Store > Offers & Discounts  *** great page
"How much attributed revenue was discounted, and how deeply, compared with all orders."
- % of Revenue Discounted: two horizontal bars (Attributed Revenue 87.5% vs All Revenue 75.6%) + pts delta. Average Discount %: 25.1% vs 21.2%.
- Revenue by Discount Depth: two 100% stacked horizontal bars (attributed vs all) segmented Full price / <10% / 10-20 / 20-30 / 30-40 / 40-50 / 50%+ in a gray->green ramp. Table: revenue + share from attributed orders vs all orders, Difference in pts pill, AOV attributed, AOV all.
- % of Revenue Discounted Over Time and Average Discount % Over Time (2 small line charts side by side, attributed vs all).
- Discounts by Campaign: campaign, send date, OFFER chip (AI-read: "Buy 2 clubs, get a free wedge", "$20 OFF 2 clubs, $50 OFF 3+"), deliveries, orders, revenue, average discount %, % of revenue discounted. Discounts by Flow same.

## Store > Landing Pages (Beta)
"See which landing pages have the highest conversion rate when linked to from campaign and flow messages." Converted within 1d|3d|5d|7d; channel toggle; Columns button; list/tile. Table URL, Page Type, Unique Clicks, Purchasers, Conversion Rate, Orders, Revenue. Lucky: no click data yet (blue banner).

## Lifecycle (5 tabs share one header) *** best section
Header card "Customer Breakdown" (All | Attributed toggle):
- "Orders by Purchase Stage": ONE segmented horizontal bar: First-time 845 / 2nd order 115 / 3rd+ order 94; solid = attributed, HATCHED = not attributed; legend chips with count + delta pill; hover card: title, definition sentence, Attributed / Not attributed / Total with orders, %, revenue.
- "Returning Customer Orders by Days Since Last Purchase": one segmented multi-color bar: <30 days 62, 30-60 12, 60-90 14, 90-180 23, 180-365 31, 365+ 66.
In-page tabs (each also a sidebar link with its own URL): First-Time Customers | Returning Customers | Returning by Purchase Stage | Time Between Orders | Winbacks.
- First-Time Customers (slug acquisition): total customers, attributed customers, % attributed, attributed revenue, attributed AOV (vs overall AOV); bars attributed vs unattributed + % line; channel table; Message Breakdown Flows|Campaigns (which messages brought first orders).
- Returning Customers: same shape for repeat orders.
- By Purchase Stage: lines 1st->2nd, 2nd->3rd, 3x+ purchasers; table w/ MEDIAN DAYS SINCE PRIOR ORDER (241 / 139 / 67), attributed orders, revenue; click a stage -> "Top Messages Driving 1st -> 2nd Purchasers" (top campaigns, top flows).
- Time Between Orders: median days All 132 / Attributed 114 / Unattributed 229 / Difference -115; histogram of returning orders by 30-day buckets since prior order (0-30 ... 360+), attributed vs unattributed stacked; table w/ pills.
- Winbacks: campaigns that won back; "Products Purchased in Winback Orders - What customers bought when they came back after 90+ days without an order" (All Winbacks | Attributed).

## Lifecycle > RFM  *** great page
"Every customer is grouped by how recently, how often, and how much they buy, then compared across the selected periods to see the movement." Callout: "Use these groups in Klaviyo - Set up RFM Sync". "Customize RFM Scoring Rules" expander.
- Grouped bars per group (Champions, Loyal, Recent, Needs Attention, At Risk, Inactive, Never Purchased): last 30 days vs previous.
- Table: previous, current, current share, ADDED, REMOVED, NET CHANGE, % change. (i) on each group.
- Click a group -> "Movement Between Groups: At Risk": start group -> end group -> profiles (At Risk -> Inactive 2,037).
- "Marketing-Attributed Movement - How much positive group movement was attributed to marketing?": Upward Movers 498, Marketing-Attributed Movers 195, Attributed Rate 39.2%; category table (Needs Attention -> Loyal/Champion, At Risk -> Loyal/Champion, Inactive -> Reactivated, Never Purchased -> Purchaser, Recent -> Loyal/Champion) w/ movers + attributed count . %; click -> top campaigns/flows that moved them.
- "How this report works": 3 expanders (Who's counted / How groups are scored / What a typical customer looks like) + footnote "Data as of Dec 8, 2026, 11:46 PM - Rebuilt from current order data, so late corrections can revise past results."

(PAGE COUNT CORRECTION: 42 pages = 1 + 6 + 6 + 7 + 3 + 6 + 5 + 1 + 7)

## Cohorts > Subscriber to First Purchase (prospect-conversion)  *** great
"See how many subscribers from October 2026 became first-time customers within 1 month of subscribing." Pickers: Subscribed Between (month), Converted Within (1 Month), "Exclude Day 0" toggle w/ (i).
KPIs: Prospect Subscribers 6,261; Converted within 1m 3.0% (186 conversions / $32.46K value); Avg Days to Conversion 3 days; Attributed Revenue $9,694.
Chart "Conversions by Days from Subscription": bars per day (attributed green / unattributed gray) + cumulative conversion rate line + dashed "Avg: 3d" marker.
"Top Messages Driving First Purchases": two tables side by side (campaigns | flows) conversions + revenue. "What They Purchased" top 25 products (All Converters | Attributed Converters).
"Subscriber to First Purchase Over Time": cohort heatmap by subscribe month: prospect subscribers, 1m / 3m / 6m / 12m conversion. Toggles All|Attributed, Rate|Count|Avg Days, table|chart.

## Cohorts > Repeat Purchase Rate (first-to-second)  *** great
"1st -> 2nd Purchase Overview - See how many first-time customers come back for a second order, and how quickly." Pickers: Purchase Stage (1st->2nd, 2nd->3rd...), First Order Month (Last 12 complete months), Repurchased Within (12 months).
KPIs: First-Time Purchasers 4,097; Repurchased within 1m 5.1% ("184 of 3,620 matured" underlined), 3m 7.5%, 6m 8.0%, 12m 7.2%; Avg Days to Second Order 96 days.
Chart: weekly bars from first purchase (attributed vs unattributed), cumulative repurchase rate line, "rate w/o attributed orders" line, dashed markers 1 month / 3m / 6m / 12m + "Avg: 96 days".
Cohort heatmap "1st -> 2nd Purchase Rate by First Order Month": first purchasers, 1m/3m/6m/12m repeat. All|Attributed, table|chart.

## Cohorts > Retention by Product
In-page tabs: Repurchase Rate by Product | LTV by Product. Product|Variant toggle, keyword filter, "Minimum first purchasers" slider.
- Repurchase: table by FIRST-PURCHASE product: first purchases, Repurchased Anything %, Repurchased Same Product %, Median Days to 2nd Order (heatmap cells). Below: "Product Repurchase Rate by First-Purchase Month" multi-line chart w/ product chips + Repurchased within dropdown.
- LTV by Product: first purchasers, 1M / 3M / 6M / 12M LTV heatmap ("Find the first-purchase products that create the highest-value customers").

## Cohorts > Product Paths  *** the "what do they buy next" view
"See the most popular product purchase paths - the sequences worth building bundles, cross-sells, and post-purchase flows around."
SANKEY: 3 columns 1st purchase -> 2nd purchase -> 3rd purchase, colored ribbons per starting product. Group By Product|Variant|Type; "Chart Resolution" slider (Top 7); keyword include/exclude.
Path Breakdown table: Purchase Step (1->2), Starting Product, Next Product, Starting Customers, Took this Path, % of Starting.

## Cohorts > LTV
"See how customer value builds after the first purchase. Includes first-time customers who placed their first order at least 12 months ago." Pickers First Order Month range, Revenue Within, Show (LTV).
KPIs: first-time purchasers 11,639; LTV after 1M $160, 3M $163, 6M $166, 12M $171; LTV after 12M excluding attributed orders $168.
Area curve (weeks from first purchase) w/ dashed markers 1 month/3m/6m/12m; second line "LTV, Excluding Attributed Orders".
"LTV by First Purchase Month" heatmap: first purchasers, first order AOV, 1m/3m/6m/12m LTV; "Recent months with immature cohorts are marked as '-'."

## Agency (single page, cross-client)  *** key for Locus
- "Agency Snapshot" card: Client Store Revenue + Client Attributed Revenue tiles (MoM + YoY pills); "Client MTD Pacing - through Dec 7" tile: "3/6 Ahead or On Track", green/red split bar, YoY|MoM toggle, rows Pacing Ahead (at or above pace) / On Track (<=10% behind) / Behind (>10% behind). Collapsed "Trailing 12-month Revenue Chart - Show" (two area lines: attributed vs total, animates in).
- Tabs: Performance | Pacing | Top Performing Campaigns.
- Performance: "Showing 7 clients", search, Export, saved views ("All clients", "+ New view"), Add filter, Columns, Sort. Table: client logo + platform icon, total revenue, attributed, campaign, flow with delta pills. Expand a client row -> CLIENT SNAPSHOT (editable fields) + MTD PACING (Set goal, progress bar, "Beat Last Year" / "Beat Last Month" boxes: month to date, same day last period, ahead by).
- Pacing: "December Pacing - Attributed Revenue - Dec 1-7 - Day 7 of 31"; toggles vs last year | vs last month, Message date | Order date; status chips Behind 3 / Within 10% 0 / Ahead 3 / Already Beat Last Year 0 / No benchmark 0. One row per client: % pill, a plain SENTENCE ("$4.3K so far - $1.2K ahead of Dec 7, 2025 ... on pace for $6.2K - last December $4.4K"), bullet bar (solid = so far, hatched = gap, tick = same day last year, light = last year total).
- Top Performing Campaigns: across all clients; All channels dropdown, List|Tiles, Export. List: campaign, client, send date, recipients, open rate, click rate, revenue; 20 per page of 100. Tiles: email creative thumbnail (or SMS "MESSAGE PREVIEW" bubble), revenue badge top right, name, client, date, 4 metric tiles; sort dropdown.

## Reporting (7)
- Report Generator: a SLIDE DECK builder with live data. Report picker + New Report; Saved Styles, Templates, Slide templates. Left: slide list (12: Title, Performance Summary, Email/SMS Campaign Performance, Campaign Breakdown, Flow Email/SMS Performance, Flow Breakdown, Email/SMS List Growth, Deliverability, Form Performance), drag reorder, duplicate, delete, "+". Center: live slide preview; warning strip "This slide is cut off at the bottom and will export that way."; "AI Context" (Download / Save). Right panel tabs Report | Slide | Block: title, Branding Agency|Client|None, header logo, brand colors, logo side, conversion metric, hide comparisons, AI NOTES (Generate Slide Notes, Generate Report Notes, Refresh all notes, AI Feedback box, notes position Top|Left|Right), layout types. Export PDF. Slide library modal: Hiro | Team tabs, categories Overview 3 / Retention 7 / Campaigns 4 / Flows 4 / List Growth 5 / Deliverability 3 (26 slides), preview + "Insert after" + "Save current slide as template".
- Custom Dashboard: "<Client> Dashboard", Client View <-> Edit Mode toggle. Tabs Overview | First Time Customers | Returning Customers | Winbacks (rename/delete/+ Add Tab in edit). Blocks = the same cards as the app (Performance Summary, Breakdown by Message Type / Channel / Customer Type, campaign + flow panels with metric tables). Edit mode adds "AI Summary" rich text block + "Generate dashboard notes", and drag / duplicate / delete per block. Client Pacing widget available. This is the page clients log in to.
- Slack Notifications: Connect Slack; "Add a New Notification" tiles: Client recap, Agency roundup, Flow change alert (New), Metric change alert (New), Plan limit alert (New). Tabs Scheduled Updates | Alerts; chips Active / Needs a look / Paused / All; table update, schedule, status, last post.
- Export Data: Group By (Month), Comparison, toggles Show previous values / Show change columns, Fields as draggable chips, live Preview table, Download CSV, save presets, schedule by email (up to 20 people).
- Tracked Metrics: any Klaviyo metric as a conversion: Conversions | Event Value toggle; total, attributed, share; attributed vs unattributed bars + % line; by message type; top campaigns.
- A/B Tests: channel chips, "Highlight winners by" metric; tabs Campaign A/B Tests | Flow A/B Tests; expandable tests; "A/B Variations" grouped by keywords; Variation Details table with trophy on the winner and heatmap cells.
- Deliverability: tabs Email | SMS | WhatsApp. SCORE 60 "Fair" (+19 vs comparison) with graded rows (Open Rate Excellent, Click Rate Poor, Bounce Good, Unsub Good, Spam Fair, each with the threshold written under it); score over time bars; by inbox provider (Gmail, Verizon, Apple, Outlook, Office 365) KPIs + table; "How email deliverability is scored" expander; Campaigns + Flows tables "showing campaigns with fair or poor performance on any metric", problem cells shaded amber/red.

## Profile menu
- What's new (slug product-updates): "What's new in Hiro". Left rail = dates (Nov 18, Nov 9, Oct 25, Oct 20, Oct 4), each expands to its feature names (anchor links). Right = one long card per release: per feature a tag row (New / Beta / Improved + location "Flows -> Flow Journeys"), a benefit headline ("See the path to a first order with Flow Journeys"), 2 sentences, a product screenshot or small explainer diagram, 3 green-dot bullets (bold lead-in), deep link to the page. Small items go in a 2-col card grid ("Braze, Mailchimp, and more"). Roughly every 1-2 weeks.
  - Flow Journeys (seen here): Sankey of the flows/campaigns a new profile got step by step to "Ordered"; tabs Pre-Purchase | Post-Purchase; KPIs new profiles, placed first order %, revenue, got no flow message %; Window / Depth / Subscribed on pickers; group by message or flow.
  - Linear attribution explainer: one customer's path Email Mon -> Email Wed -> SMS Thu -> Order $100; last touch = SMS $100 bar vs linear = 3 x $33 bar.
  - Others: click maps, Hiro AI tags, Subscriber Value, pacing by order date (message date vs order date explainer), Klaviyo plan limits alert, order filters, Reports in Claude and ChatGPT, MCP for client users, Slack alerts, form A/B tests, reporting by locale, refresh now, export email copy, data export by email, switch conversion metrics, RFM in reports, chart granularity, deliverability score, repeat purchase stages, RFM groups, order breakdowns, shared views.
- Client Updates: popover of background jobs ("RUNNING - Detailed Data Collection Started - Lucky Golf - Loading history - 6h 42m" with progress bar; "View all client updates").
- Account Settings (tabs): Connect Clients (table id, client, added, API key masked, status, billing; chips All / Billable / Active / Connection issue / Onboarding; Group clients; Add client) | Client Access (invite client user, permission "Dashboard Only", MCP checkbox, which clients) | Team Seats | Billing | Branding (logo light/dark, 3 colors, backgrounds, header/body fonts, slide preview) | Slack | API | MCP (server URL for Claude / ChatGPT).
- Client Settings (left nav groups): ATTRIBUTION: Klaviyo Attribution (model Last touch / Linear, windows per channel, exclude bots/transactional), Order Filters (rules + "Filter Impact" preview before saving). METRICS & DATA: Conversion Metrics, Custom Fields, Tracked Segments, Detailed Data Collection. INTEGRATIONS: Subscriptions, Alia, Attentive, Postscript, Redo, Tapcart, RFM Segment Sync (push RFM groups to Klaviyo as segments). APPEARANCE: Branding.
- Sidebar bottom: Account picker, "Data Up to Date" pill (click: last updated time + "Refresh now, last time 5 min"), gear, Manage Account.

COVERED: 42 of 42 sidebar pages + What's new + Client Updates + Account Settings (4 of 8 tabs) + Client Settings (3 of 13). Not opened: Billing, API, Team Seats, Slack tabs; Documentation/FAQ; Change Password; Log Out.
