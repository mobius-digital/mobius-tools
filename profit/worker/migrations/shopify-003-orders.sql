-- Shopify order webhooks + customer compliance (2026-12-01, src/shoporders.js). One row per order, NO name, email,
-- phone or address; refunds per refund id; customers/data_request exports for the team to send. The worker creates these
-- itself on first use (ensureShopOrders), so running this file is optional. Also the p_shopify columns for the order-day
-- re-read and the read_all_orders history backfill (each ALTER fails on its own once done).
--   npx wrangler d1 execute mobius-account-health --remote --file=migrations/shopify-003-orders.sql   (from profit/worker)
CREATE TABLE IF NOT EXISTS p_shop_orders (
  shop TEXT NOT NULL, order_id TEXT NOT NULL, act_id TEXT,
  created_at TEXT, processed_at TEXT, updated_at TEXT, updated_ms INTEGER, cancelled_at TEXT,
  source_name TEXT, currency TEXT, total REAL, subtotal REAL, discounts REAL, shipping REAL, taxes REAL,
  refunded REAL NOT NULL DEFAULT 0, financial_status TEXT, test INTEGER NOT NULL DEFAULT 0, customer_id TEXT,
  landing_path TEXT, referring_site TEXT, utm_source TEXT, utm_medium TEXT, utm_campaign TEXT, utm_content TEXT,
  utm_term TEXT, tw_adid TEXT, fbclid TEXT, gclid TEXT, ttclid TEXT,
  received_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (shop, order_id));
CREATE INDEX IF NOT EXISTS p_shop_orders_customer_idx ON p_shop_orders (shop, customer_id);
CREATE INDEX IF NOT EXISTS p_shop_orders_act_idx ON p_shop_orders (act_id, created_at);
CREATE TABLE IF NOT EXISTS p_shop_order_refunds (
  shop TEXT NOT NULL, refund_id TEXT NOT NULL, order_id TEXT NOT NULL, created_at TEXT, amount REAL NOT NULL DEFAULT 0,
  PRIMARY KEY (shop, refund_id));
CREATE INDEX IF NOT EXISTS p_shop_order_refunds_order_idx ON p_shop_order_refunds (shop, order_id);
CREATE TABLE IF NOT EXISTS p_shop_data_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT, shop TEXT NOT NULL, customer_id TEXT, request_id TEXT,
  requested_at TEXT NOT NULL DEFAULT (datetime('now')), export_json TEXT, status TEXT NOT NULL DEFAULT 'ready',
  sent_at TEXT);
CREATE INDEX IF NOT EXISTS p_shop_data_requests_shop_idx ON p_shop_data_requests (shop, status);
ALTER TABLE p_shopify ADD COLUMN orders_dirty_day TEXT;
ALTER TABLE p_shopify ADD COLUMN backfill_cursor TEXT;
ALTER TABLE p_shopify ADD COLUMN backfill_done_at TEXT;
ALTER TABLE p_shopify ADD COLUMN backfill_error TEXT;
