-- Marketing cost flag on custom expenses (2026-12-07, Cole's MER definitions). A cost is ONE of: ad spend
-- (is_ad_spend), marketing cost (is_marketing_cost: agency fee, creative production, marketing tools, creator
-- retainers), or another fixed cost. Marketing costs stay fixed costs for Net profit and are the extra bottom of
-- Fully loaded MER (Store sales / (Ad spend + marketing costs), monthly only). This file is the ONLY thing that adds
-- the column: src/expenses.js ensure() never does (it only checks whether it is there), so this never meets a column
-- ensure() made. Until it runs, saves leave the flag out. Run once (from profit/worker):
--   npx wrangler d1 execute mobius-account-health --remote --file migrations/expenses-002-marketing-cost.sql
ALTER TABLE p_expense ADD COLUMN is_marketing_cost INTEGER NOT NULL DEFAULT 0;
