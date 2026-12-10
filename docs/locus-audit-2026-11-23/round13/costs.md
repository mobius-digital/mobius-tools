# Brand costs and net profit (asked by Rob at Yak Sports, Nov 24; Cole agrees)

Checked 2026-11-25 in profit/worker/src/expenses.js and worker.js dayEconomics.

## Already there (old Locus)
- Fixed costs per brand in table p_expense: agency fee, software, team, rent, other. Kinds: monthly (spread evenly over the month's days), once, % of revenue, % of ad spend, per order. Start and end dates. A brand login can edit its own. Net profit = contribution margin minus these, on the P&L page only.
- Product cost, payment fees, handling, shipping cost: read per day from Triple Whale's cost settings.
- Returns: inside the revenue line already.

## Missing, added to the plan (after Dec 1)
1. Costs page in profit/v5 (brand menu; brand owner and team edit). Home shows "costs missing" when fixed costs or shipping cost are empty.
2. Daily Brief and reports ignore p_expense today. Add net profit after fixed costs to both.
3. Real shipping cost. Order: Shopify label cost (needs a new app permission and a re-review), ShipStation / ShipBob connection, typed per-order amount (works now as kind per_order).
4. Product cost from Shopify (cost per item) for brands with no Triple Whale. Part of "Shopify as the default source".

## Needs Cole
- Who ships for each brand (decides which connection first; Yak first).
- Should a client see net profit after the agency fee on its own pages? Default: yes.
