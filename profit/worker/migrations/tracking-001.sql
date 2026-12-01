-- Locus own tracking, PR 2 (2026-12-01): the shared-D1 tables that tie the web pixel to a store (src/shoppixel.js).
--   p_lc_shop        one row per store that turned the pixel on: its random ingest key (the pixel's accountID setting,
--                    what the locus-track worker checks on every event), the Shopify pixel id, the email matching
--                    flag (off), the store's time zone, and the status the track worker writes every 15 minutes.
--   lc_redact_queue  customers/redact and shop/redact requests for the track worker to carry out on visitor rows.
-- The profit worker also creates these on first use (ensureLcShop), so a missed run never breaks a webhook.
--   npx wrangler d1 execute mobius-account-health --remote --file=migrations/tracking-001.sql   (from profit/worker)
--   npx wrangler d1 execute mobius-locus-test --remote --file=migrations/tracking-001.sql
CREATE TABLE IF NOT EXISTS p_lc_shop (
  shop TEXT PRIMARY KEY, act_id TEXT NOT NULL, ingest_key TEXT NOT NULL UNIQUE, enabled INTEGER NOT NULL DEFAULT 1,
  pixel_id TEXT, email_match INTEGER NOT NULL DEFAULT 0, tz TEXT, embed_seen_at TEXT, last_event_at TEXT,
  events_24h INTEGER, created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS lc_redact_queue (
  id INTEGER PRIMARY KEY AUTOINCREMENT, shop TEXT NOT NULL, kind TEXT NOT NULL, customer_id TEXT, order_ids TEXT,
  requested_at TEXT NOT NULL DEFAULT (datetime('now')), done_at TEXT);
CREATE INDEX IF NOT EXISTS lc_redact_queue_open ON lc_redact_queue (done_at, id);
