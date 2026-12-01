-- Online store split on the Shopify daily totals (2026-12-01, v6 reports, B-web).
-- Shopify orders whose sourceName is exactly 'web' (the Online Store; never Amazon, TikTok Shop, Whatnot or POS),
-- summed per store day like the unprefixed columns. Written only on orders-money days (shopsync.js); NULL otherwise.
-- The worker also adds these itself on first use (shopsync.js ensureShopDaily, one ALTER each, a duplicate fails
-- harmlessly), so running this file is optional. Each statement fails on its own once the column exists.
--   npx wrangler d1 execute mobius-account-health --remote --file=migrations/shopify-002-web-split.sql   (from profit/worker)
ALTER TABLE p_shop_daily ADD COLUMN web_total_sales REAL;
ALTER TABLE p_shop_daily ADD COLUMN web_taxes REAL;
ALTER TABLE p_shop_daily ADD COLUMN web_shipping REAL;
ALTER TABLE p_shop_daily ADD COLUMN web_gross_sales REAL;
ALTER TABLE p_shop_daily ADD COLUMN web_refunds REAL;
ALTER TABLE p_shop_daily ADD COLUMN web_sales REAL;
ALTER TABLE p_shop_daily ADD COLUMN web_orders INTEGER;
ALTER TABLE p_shop_daily ADD COLUMN web_new_orders INTEGER;
-- When the split was written (storesource.js webCovered needs it after the day ended).
ALTER TABLE p_shop_daily ADD COLUMN web_at TEXT;
