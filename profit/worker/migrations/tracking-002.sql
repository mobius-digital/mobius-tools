-- Locus own tracking, PR 3 (2026-12-01): the order join, in the shared database.
--   lc_journey  Shopify's customerJourneySummary moments per web order (src/shopjourney.js, run hourly by account-health).
--   lc_order    one row per joined web order: how it was joined (join_via), how many touches, paid touches, cross device.
--   lc_touch    the touches of each order, oldest first (seq 1). Written whole by the locus-track worker
--               (track/worker/src/join.js): delete then insert in one batch, so a re-run only converges.
--   p_shop_orders gains the Locus tags, three more click id types, the checkout and cart tokens, the embed's visitor and
--               session ids, created_ms, and the journey stamp (journey_at, journey_ready, order_index).
-- No name, email, phone, address, IP or click id VALUE in any of these (lc_touch keeps the click id type only).
-- The profit worker also makes all of this on first use (shoporders.js ensureShopOrders), so a missed run never breaks
-- a webhook. Tables and their indexes come first (safe to run twice). Each ALTER after them fails on its own once the
-- column exists (the worker may already have added it): if wrangler stops at "duplicate column name", run the lines
-- after the one that failed. The checkout index goes last because it needs its column.
-- So: run this BEFORE the deploy, or skip it altogether (the worker's ensure makes the same tables and columns).
--   npx wrangler d1 execute mobius-account-health --remote --file=migrations/tracking-002.sql   (from profit/worker)
--   npx wrangler d1 execute mobius-locus-test --remote --file=migrations/tracking-002.sql
CREATE TABLE IF NOT EXISTS lc_journey (
  shop TEXT NOT NULL, order_id TEXT NOT NULL, seq INTEGER NOT NULL, at_ms INTEGER NOT NULL, source TEXT,
  source_type TEXT, landing_path TEXT, referrer_host TEXT, utm_source TEXT, utm_medium TEXT, utm_campaign TEXT,
  utm_content TEXT, utm_term TEXT, PRIMARY KEY (shop, order_id, seq));
CREATE TABLE IF NOT EXISTS lc_order (
  shop TEXT NOT NULL, order_id TEXT NOT NULL, act_id TEXT, day TEXT NOT NULL, created_ms INTEGER NOT NULL,
  total REAL, web INTEGER NOT NULL DEFAULT 1, new_customer INTEGER, vid TEXT, join_via TEXT,
  touches INTEGER NOT NULL DEFAULT 0, paid_touches INTEGER NOT NULL DEFAULT 0, cross_device INTEGER NOT NULL DEFAULT 0,
  joined_at TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY (shop, order_id));
CREATE INDEX IF NOT EXISTS lc_order_act_day ON lc_order (act_id, day);
CREATE TABLE IF NOT EXISTS lc_touch (
  shop TEXT NOT NULL, order_id TEXT NOT NULL, seq INTEGER NOT NULL,
  act_id TEXT, at_ms INTEGER NOT NULL, via TEXT NOT NULL, kind TEXT NOT NULL DEFAULT 'click',
  channel TEXT, platform TEXT, campaign_id TEXT, adset_id TEXT, ad_id TEXT, click_id_type TEXT,
  utm_source TEXT, utm_medium TEXT, utm_campaign TEXT, utm_content TEXT, utm_term TEXT,
  landing_path TEXT, sid TEXT, cross_device INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (shop, order_id, seq));
CREATE INDEX IF NOT EXISTS lc_touch_ad ON lc_touch (act_id, ad_id, at_ms);
ALTER TABLE p_shop_orders ADD COLUMN lc_src TEXT;
ALTER TABLE p_shop_orders ADD COLUMN lc_adid TEXT;
ALTER TABLE p_shop_orders ADD COLUMN lc_asid TEXT;
ALTER TABLE p_shop_orders ADD COLUMN lc_cid TEXT;
ALTER TABLE p_shop_orders ADD COLUMN gbraid TEXT;
ALTER TABLE p_shop_orders ADD COLUMN wbraid TEXT;
ALTER TABLE p_shop_orders ADD COLUMN msclkid TEXT;
ALTER TABLE p_shop_orders ADD COLUMN checkout_token TEXT;
ALTER TABLE p_shop_orders ADD COLUMN cart_token TEXT;
ALTER TABLE p_shop_orders ADD COLUMN lc_vid TEXT;
ALTER TABLE p_shop_orders ADD COLUMN lc_sid TEXT;
ALTER TABLE p_shop_orders ADD COLUMN created_ms INTEGER;
ALTER TABLE p_shop_orders ADD COLUMN journey_at TEXT;
ALTER TABLE p_shop_orders ADD COLUMN journey_ready INTEGER;
ALTER TABLE p_shop_orders ADD COLUMN order_index INTEGER;
ALTER TABLE p_shopify ADD COLUMN journey_denied_at TEXT;
ALTER TABLE p_shopify ADD COLUMN journey_error TEXT;
ALTER TABLE p_shopify ADD COLUMN journey_try_at TEXT;
CREATE INDEX IF NOT EXISTS p_shop_orders_checkout_idx ON p_shop_orders (shop, checkout_token);
