-- Locus own tracking, PR 5 (2026-12-01): the side by side, in the shared database.
--   lc_coverage  per brand per store day (the last 35 days, rewritten daily by the locus-track worker, compare.js): web
--                orders, how many the order join tied to a visit, by source, cross device, and the pixel events that
--                arrived that day (NULL before the pixel was on and for a brand with no pixel).
-- The gate summary goes into the existing settings table as key lcGate:<brand> (JSON); no new table for it.
-- The platform and ad numbers are read live from tw_ad_attr (Triple Whale restates), so nothing else is stored.
-- via_person is not in the plan's DDL: the order join (PR 3) has a 'person' source, and without a column those orders
-- would vanish from the split. Counts only: no name, email, phone, address or IP.
-- The locus-track worker also makes this on first use (compare.js COVERAGE_DDL), so the run is a safety net.
--   npx wrangler d1 execute mobius-account-health --remote --file=migrations/tracking-003.sql   (from profit/worker)
--   npx wrangler d1 execute mobius-locus-test --remote --file=migrations/tracking-003.sql
CREATE TABLE IF NOT EXISTS lc_coverage (
  act_id TEXT NOT NULL, day TEXT NOT NULL, web_orders INTEGER NOT NULL DEFAULT 0, joined INTEGER NOT NULL DEFAULT 0,
  via_pixel INTEGER NOT NULL DEFAULT 0, via_checkout INTEGER NOT NULL DEFAULT 0, via_cart INTEGER NOT NULL DEFAULT 0,
  via_person INTEGER NOT NULL DEFAULT 0, via_journey INTEGER NOT NULL DEFAULT 0, via_landing INTEGER NOT NULL DEFAULT 0,
  via_none INTEGER NOT NULL DEFAULT 0, cross_device INTEGER NOT NULL DEFAULT 0, events INTEGER,
  computed_at TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY (act_id, day));
-- The lc: orders drill (hub.js) looks an order up by brand and order id.
CREATE INDEX IF NOT EXISTS p_shop_orders_act_order ON p_shop_orders (act_id, order_id);
