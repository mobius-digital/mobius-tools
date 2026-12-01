-- D1 locus-track (binding PX): visitor events, sessions and id links from the Locus web pixel (own tracking PR 2).
-- The worker also creates these on first use (src/store.js ensureTrack), so running this file is optional:
--   npx wrangler d1 execute locus-track --remote --file=schema.sql        (from track/worker)
--   npx wrangler d1 execute locus-track-test --remote --file=schema.sql
-- Never stored: IP address, user agent string, raw email, any query key outside KEEP_KEYS (src/tags.js).
CREATE TABLE IF NOT EXISTS lc_event (
  shop TEXT NOT NULL, event_id TEXT NOT NULL, name TEXT NOT NULL, at_ms INTEGER NOT NULL, day TEXT NOT NULL,
  vid TEXT NOT NULL, sid TEXT NOT NULL, client_id TEXT, path TEXT, product_id TEXT, variant_id TEXT,
  value REAL, currency TEXT, cart_token TEXT, checkout_token TEXT, order_id TEXT, customer_id TEXT,
  received_at TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY (shop, event_id));
CREATE INDEX IF NOT EXISTS lc_event_sid ON lc_event (shop, sid);
CREATE INDEX IF NOT EXISTS lc_event_checkout ON lc_event (shop, checkout_token) WHERE checkout_token IS NOT NULL;
CREATE INDEX IF NOT EXISTS lc_event_order ON lc_event (shop, order_id) WHERE order_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS lc_event_day ON lc_event (shop, day, name);
-- Added to the plan's schema: the 15-minute status count (events in 24 hours) and the 90-day purge read by received_at.
CREATE INDEX IF NOT EXISTS lc_event_received ON lc_event (shop, received_at);
CREATE INDEX IF NOT EXISTS lc_event_vid ON lc_event (shop, vid);

CREATE TABLE IF NOT EXISTS lc_session (
  shop TEXT NOT NULL, sid TEXT NOT NULL, vid TEXT NOT NULL, client_id TEXT, act_id TEXT,
  start_ms INTEGER NOT NULL, last_ms INTEGER NOT NULL, day TEXT NOT NULL, landing_path TEXT, referrer_host TEXT,
  channel TEXT, platform TEXT, campaign_id TEXT, adset_id TEXT, ad_id TEXT, click_id_type TEXT, click_id TEXT,
  utm_source TEXT, utm_medium TEXT, utm_campaign TEXT, utm_content TEXT, utm_term TEXT,
  device TEXT, country TEXT, page_views INTEGER NOT NULL DEFAULT 0, atc INTEGER NOT NULL DEFAULT 0,
  checkouts INTEGER NOT NULL DEFAULT 0, purchases INTEGER NOT NULL DEFAULT 0, consent_a INTEGER, consent_m INTEGER,
  PRIMARY KEY (shop, sid));
CREATE INDEX IF NOT EXISTS lc_session_vid ON lc_session (shop, vid, start_ms);
CREATE INDEX IF NOT EXISTS lc_session_day ON lc_session (shop, day);
CREATE INDEX IF NOT EXISTS lc_session_ad ON lc_session (shop, ad_id, day);

CREATE TABLE IF NOT EXISTS lc_id_link (
  shop TEXT NOT NULL, key_type TEXT NOT NULL, key_value TEXT NOT NULL, vid TEXT NOT NULL,
  first_ms INTEGER NOT NULL, last_ms INTEGER NOT NULL, PRIMARY KEY (shop, key_type, key_value, vid));
CREATE INDEX IF NOT EXISTS lc_id_link_vid ON lc_id_link (shop, vid);
-- key_type: client_id | cart_token | checkout_token | customer_id | email_h (flag only)

-- Orders of a join chunk that failed (src/join.js, review R2-3): the next run tries each one on its own. Order ids only.
CREATE TABLE IF NOT EXISTS lc_join_retry (
  shop TEXT NOT NULL, order_id TEXT NOT NULL, tries INTEGER NOT NULL DEFAULT 0, error TEXT, at_ms INTEGER NOT NULL,
  PRIMARY KEY (shop, order_id));
