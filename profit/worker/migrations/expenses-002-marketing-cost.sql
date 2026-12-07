-- Marketing cost flag on custom expenses (2026-12-07, Cole's MER definitions). A cost is ONE of: ad spend
-- (is_ad_spend), marketing cost (is_marketing_cost: agency fee, creative production, marketing tools, creator
-- retainers), or another fixed cost. Marketing costs stay fixed costs for Net profit and are the extra bottom of
-- Fully loaded MER (Store sales / (Ad spend + marketing costs), monthly only). src/expenses.js ensure() also adds the
-- column on first use. Run once: wrangler d1 execute <db> --remote --file migrations/expenses-002-marketing-cost.sql
ALTER TABLE p_expense ADD COLUMN is_marketing_cost INTEGER NOT NULL DEFAULT 0;
