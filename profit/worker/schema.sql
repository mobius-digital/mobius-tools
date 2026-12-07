-- Mobius Profit — additive schema on the shared mobius-account-health D1.
-- Apply:  npx wrangler d1 execute mobius-account-health --remote --file=schema.sql
-- Every table here is prefixed p_ so it can never collide with Account Health's.

-- Per-SKU cost overrides. Sourced from Shopify variant unitCost where available,
-- otherwise entered by hand. `sku = '*'` is the client-wide fallback cost rate.
CREATE TABLE IF NOT EXISTS p_sku_costs (
  act_id     TEXT NOT NULL,
  sku        TEXT NOT NULL,
  title      TEXT,
  unit_cost  REAL,
  source     TEXT NOT NULL DEFAULT 'manual',   -- shopify | manual
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (act_id, sku)
);

-- Snapshot of each client's cost-data health, refreshed nightly so the
-- all-clients view doesn't recompute 6 x 60 days on every page load.
CREATE TABLE IF NOT EXISTS p_cost_health (
  act_id      TEXT PRIMARY KEY,
  verdict     TEXT NOT NULL,                   -- good | noisy | broken | none | override
  reason      TEXT,
  blended     REAL,
  p10         REAL,
  p90         REAL,
  negatives   INTEGER,
  days        INTEGER,
  checked_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

-- The agreed month plan. The GOALS themselves still live in brands.goals_json (was accounts.goals_json before phase 3),
-- because that is the one field every tool reads; this table carries the story
-- around them: what the plan was built from, the growth we chose, and whether the
-- client has actually signed off on it.
CREATE TABLE IF NOT EXISTS p_plan (
  act_id         TEXT NOT NULL,
  month          TEXT NOT NULL,                  -- YYYY-MM
  growth_pct     REAL,                           -- 0.10 = +10% on the basis
  basis_sales    REAL,                           -- what last month / the run-rate was
  basis_label    TEXT,                           -- how the basis was derived
  required_spend REAL,                           -- spend the goal implies at trailing aMER
  expected_cm    REAL,
  agreed_at      TEXT,                           -- set when the client signs off
  agreed_by      TEXT,
  share_token    TEXT,                           -- read-only client link
  note           TEXT,
  -- Assumptions the planner OVERRODE, plus the spend floor. A forecast is made of
  -- assumptions; the only honest thing to do is name them, say where the default
  -- came from, and let the number be changed. Absent keys mean "use the measured
  -- value", so a plan saved before this existed behaves exactly as it did.
  --   { returning_per_day, amer, margin, spend_floor_per_day }
  assumptions_json TEXT,
  updated_at     TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (act_id, month)
);
CREATE INDEX IF NOT EXISTS p_plan_token_idx ON p_plan (share_token);

-- Read-only client link for the Profit snapshot (the Phase-0 PRD open question:
-- "should clients get a read-only link to their own Profit page?"). One token per
-- client, regenerable. Deliberately a separate table from p_plan: the plan link and
-- the performance link have different lifetimes and you may want one without the other.
CREATE TABLE IF NOT EXISTS p_profit_share (
  act_id     TEXT PRIMARY KEY,
  token      TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS p_profit_share_token_idx ON p_profit_share (token);

-- Shopify OAuth. One unlisted public app installs on every client store, so tokens
-- are per-shop and arrive through the authorization code grant. `act_id` is filled in
-- once we match the shop domain to a brand (its triple_whale connection, brand_accounts.tw_shop).
-- Since brand-first phase 3 (2026-10-08) act_id here, as in every p_ table, is the BRAND id.
CREATE TABLE IF NOT EXISTS p_shopify (
  shop           TEXT PRIMARY KEY,          -- foo.myshopify.com
  act_id         TEXT,                      -- matched to brand_accounts.tw_shop, null until then
  access_token   TEXT NOT NULL,
  scopes         TEXT,
  installed_at   TEXT NOT NULL DEFAULT (datetime('now')),
  uninstalled_at TEXT,                      -- set by the app/uninstalled webhook
  last_sync_at   TEXT,
  -- Expiring offline tokens (2026-11-24, App Store requirement 3.1.2; migrations/shopify-001-expiring-tokens.sql).
  -- access_token lasts about an hour. NEVER read it directly: call shopToken() in src/shoptoken.js, which refreshes.
  refresh_token      TEXT,                  -- replaced on every refresh; good for 90 days
  expires_at         INTEGER,               -- unix seconds; NULL = an old never-expiring token, migrated on next use
  refresh_expires_at INTEGER                -- unix seconds
);
CREATE INDEX IF NOT EXISTS p_shopify_act_idx ON p_shopify (act_id);

-- Shopify daily store totals (src/shopsync.js, 2026-11-26): one row per brand per store day (shop time zone).
-- sales = total_sales - taxes (THE revenue figure). orders = PAID orders only ($0 / sample orders in zero_orders),
-- read order by order for the last 60 days (read_orders); older days carry ShopifyQL money and orders_all only
-- (orders_source 'shopifyql'). p_shopify gains orders_sync_at / orders_days / orders_error / orders_try_at (added by the code).
CREATE TABLE IF NOT EXISTS p_shop_daily (
  act_id TEXT NOT NULL, day TEXT NOT NULL, shop TEXT NOT NULL,
  gross_sales REAL, discounts REAL, returns REAL, net_sales REAL, shipping REAL, taxes REAL, total_sales REAL,
  sales REAL, refunds REAL, orders_all INTEGER,
  orders INTEGER, zero_orders INTEGER, new_orders INTEGER, returning_orders INTEGER, paid_sales REAL,
  orders_source TEXT, currency TEXT, synced_at TEXT NOT NULL DEFAULT (datetime('now')),
  orders_at TEXT,   -- the last time the orders pass finished this day (synced_at also moves on money-only runs)
  money_source TEXT,
  -- Online store only (Shopify sourceName 'web'), orders-money days only; NULL on a ShopifyQL-money day (2026-12-01).
  web_total_sales REAL, web_taxes REAL, web_shipping REAL, web_gross_sales REAL, web_refunds REAL, web_sales REAL,
  web_orders INTEGER, web_new_orders INTEGER, web_at TEXT,
  PRIMARY KEY (act_id, day)
);
CREATE INDEX IF NOT EXISTS p_shop_daily_shop_idx ON p_shop_daily (shop, day);

-- Short-lived OAuth nonces. The callback must reject any `state` it did not issue,
-- or the install can be forged.
-- A code is good for 10 minutes: older rows are rejected by the callback and swept on the next install.
CREATE TABLE IF NOT EXISTS p_oauth_state (
  state      TEXT PRIMARY KEY,
  shop       TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Shopify order webhooks (src/shoporders.js, 2026-12-01): one row per order, no name, email, phone or address.
-- p_shopify also gains orders_dirty_day, backfill_cursor, backfill_done_at, backfill_error (added by the code).
CREATE TABLE IF NOT EXISTS p_shop_orders (
  shop TEXT NOT NULL, order_id TEXT NOT NULL, act_id TEXT,
  created_at TEXT, processed_at TEXT, updated_at TEXT, updated_ms INTEGER, cancelled_at TEXT,
  source_name TEXT, currency TEXT, total REAL, subtotal REAL, discounts REAL, shipping REAL, taxes REAL,
  refunded REAL NOT NULL DEFAULT 0, financial_status TEXT, test INTEGER NOT NULL DEFAULT 0, customer_id TEXT,
  landing_path TEXT, referring_site TEXT, utm_source TEXT, utm_medium TEXT, utm_campaign TEXT, utm_content TEXT,
  utm_term TEXT, tw_adid TEXT, fbclid TEXT, gclid TEXT, ttclid TEXT,
  received_at TEXT NOT NULL DEFAULT (datetime('now')),
  -- own tracking PR 3 (migrations/tracking-002.sql): Locus tags, more click ids, tokens for the join, the journey stamp
  lc_src TEXT, lc_adid TEXT, lc_asid TEXT, lc_cid TEXT, gbraid TEXT, wbraid TEXT, msclkid TEXT,
  checkout_token TEXT, cart_token TEXT, lc_vid TEXT, lc_sid TEXT, created_ms INTEGER,
  journey_at TEXT, journey_ready INTEGER, order_index INTEGER,
  order_number TEXT,   -- the order number as Shopify shows it (#1234), v7 Ads > Orders 2026-12-02
  PRIMARY KEY (shop, order_id));
CREATE INDEX IF NOT EXISTS p_shop_orders_customer_idx ON p_shop_orders (shop, customer_id);
CREATE INDEX IF NOT EXISTS p_shop_orders_act_idx ON p_shop_orders (act_id, created_at);
CREATE INDEX IF NOT EXISTS p_shop_orders_checkout_idx ON p_shop_orders (shop, checkout_token);
CREATE INDEX IF NOT EXISTS p_shop_orders_act_order ON p_shop_orders (act_id, order_id);

-- The order join (own tracking PR 3, src/shoporders.js ATTR_DDL; written by the locus-track worker, join.js).
-- lc_journey: Shopify's customerJourneySummary moments per order (src/shopjourney.js). lc_order: one row per joined web
-- order. lc_touch: its touches, oldest first. No name, email, phone, address, IP or click id value in any of them.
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
-- The side by side (own tracking PR 5, migrations/tracking-003.sql; written daily by the locus-track worker, compare.js).
CREATE TABLE IF NOT EXISTS lc_coverage (
  act_id TEXT NOT NULL, day TEXT NOT NULL, web_orders INTEGER NOT NULL DEFAULT 0, joined INTEGER NOT NULL DEFAULT 0,
  via_pixel INTEGER NOT NULL DEFAULT 0, via_checkout INTEGER NOT NULL DEFAULT 0, via_cart INTEGER NOT NULL DEFAULT 0,
  via_person INTEGER NOT NULL DEFAULT 0, via_journey INTEGER NOT NULL DEFAULT 0, via_landing INTEGER NOT NULL DEFAULT 0,
  via_none INTEGER NOT NULL DEFAULT 0, cross_device INTEGER NOT NULL DEFAULT 0, events INTEGER,
  computed_at TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY (act_id, day));

CREATE TABLE IF NOT EXISTS p_shop_order_refunds (
  shop TEXT NOT NULL, refund_id TEXT NOT NULL, order_id TEXT NOT NULL, created_at TEXT, amount REAL NOT NULL DEFAULT 0,
  PRIMARY KEY (shop, refund_id));
CREATE INDEX IF NOT EXISTS p_shop_order_refunds_order_idx ON p_shop_order_refunds (shop, order_id);
CREATE TABLE IF NOT EXISTS p_shop_data_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT, shop TEXT NOT NULL, customer_id TEXT, request_id TEXT,
  requested_at TEXT NOT NULL DEFAULT (datetime('now')), export_json TEXT, status TEXT NOT NULL DEFAULT 'ready',
  sent_at TEXT);
CREATE INDEX IF NOT EXISTS p_shop_data_requests_shop_idx ON p_shop_data_requests (shop, status);

-- A brand's store address, typed by the team (POST /api/connections/address). For brands with no Triple Whale shop
-- to read it from: gives the brand an install link and lets the install match itself to the brand.
CREATE TABLE IF NOT EXISTS p_shop_address (
  act_id     TEXT PRIMARY KEY,
  shop       TEXT NOT NULL,                 -- brand.myshopify.com
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Real cohorts: customers grouped by the month of their FIRST order, followed
-- forward. Sourced from Shopify (Triple Whale has no per-customer history), so rows
-- exist only for stores that have connected. lifetime_* are all-time to `as_of`.
CREATE TABLE IF NOT EXISTS p_cohorts (
  act_id           TEXT NOT NULL,
  cohort_month     TEXT NOT NULL,            -- YYYY-MM of first order
  customers        INTEGER,
  repeat_customers INTEGER,                  -- of those, how many ever ordered again
  lifetime_spend   REAL,
  lifetime_orders  INTEGER,
  as_of            TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (act_id, cohort_month)
);

-- The App Store reviewer needs a login, Shopify rejects Google SSO test accounts, and
-- the real password would expose six live brands. `demo = 1` marks the one fabricated
-- account a demo session is pinned to; it is also written with active = 0 so Account
-- Health's lists and the Slack brief, which both require active = 1, can never see it.
-- Additive on the SHARED accounts table, so it must tolerate already existing.
-- Since brand-first phase 3 the demo brand is brands.status = 'demo' (brand_accounts.demo = 1);
-- this column on accounts is no longer read and is kept only so a fresh database still applies.
-- (2026-10-08) accounts.demo was retired with the brand-first rebuild: a demo brand is brands.status = 'demo'.

-- A FROZEN snapshot of the creative browser, for sending to a client.
-- Frozen, not live, for the same reason reports are: a link that keeps moving
-- disagrees with the message that announced it within hours. The rows and the
-- baked cover images are stored whole, so the client sees exactly what was on
-- screen when it was shared, forever. One row per share - unlike p_profit_share
-- there is no stable per-client link, because the whole point is that it
-- captures a particular question at a particular moment.
CREATE TABLE IF NOT EXISTS p_ad_share (
  token      TEXT PRIMARY KEY,
  act_id     TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  label      TEXT,
  data_json  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS p_ad_share_act_idx ON p_ad_share (act_id, created_at);

-- Ambassadors: the living creator brief, one per brand (2026-09-16).
-- Staff edit it on the Ambassadors tab; creators read it on the public link
-- tools.go-mobius-digital.com/angles/<slug>. Additive, p_-prefixed, shared DB.

-- One row per brand that has a creator link.
CREATE TABLE IF NOT EXISTS p_amb_brand (
  act_id          TEXT PRIMARY KEY,
  slug            TEXT NOT NULL UNIQUE,          -- the link: /angles/<slug>
  live            INTEGER NOT NULL DEFAULT 0,    -- 0 = the link says "not ready yet"
  display_name    TEXT,                          -- what creators see (defaults to the brand name)
  intro           TEXT,                          -- top of the page and the PDF
  about           TEXT,                          -- what the product is, in two lines
  audience        TEXT,                          -- who we are talking to
  accent          TEXT,                          -- brand colour, hex
  logo_url        TEXT,
  submit_platform TEXT DEFAULT 'TRYBE',
  submit_url      TEXT,                          -- where Film this sends creators
  submit_label    TEXT,                          -- button text
  avoid_json      TEXT,                          -- [{title, why}]  "please stop filming this"
  rules_json      TEXT,                          -- [string]  claims and compliance
  season_json     TEXT,                          -- {title, line, until, next, highlight:[from,to] (MM-DD)}
  show_inspo      INTEGER NOT NULL DEFAULT 1,
  updated_at      TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Sections: "Hot right now" is the pinned one (pinned = 1); the rest are the team's.
CREATE TABLE IF NOT EXISTS p_amb_section (
  id         TEXT PRIMARY KEY,
  act_id     TEXT NOT NULL,
  name       TEXT NOT NULL,
  line       TEXT,
  icon       TEXT,            -- Lucide name
  icon_svg   TEXT,            -- the Lucide node markup, stored so the public page needs no icon library
  color      TEXT,            -- hex
  enabled    INTEGER NOT NULL DEFAULT 1,
  pinned     INTEGER NOT NULL DEFAULT 0,
  sort       INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS p_amb_section_act ON p_amb_section (act_id, sort);

-- Angles. `hot` pins an angle into Hot right now on top of its own section.
CREATE TABLE IF NOT EXISTS p_amb_angle (
  id           TEXT PRIMARY KEY,
  act_id       TEXT NOT NULL,
  section_id   TEXT,
  hot          INTEGER NOT NULL DEFAULT 0,
  hot_sort     INTEGER NOT NULL DEFAULT 0,
  sort         INTEGER NOT NULL DEFAULT 0,
  status       TEXT NOT NULL DEFAULT 'live',   -- live | draft
  title        TEXT NOT NULL,
  argument     TEXT,        -- the angle in one sentence (the reason to buy)
  who          TEXT,        -- who it is for
  products     TEXT,        -- free text, e.g. "Halloween bundle"
  format       TEXT,        -- e.g. "Split screen", "Get ready with me"
  lever        TEXT,        -- the psychological lever (staff only)
  openers_json TEXT,        -- [string]
  shots_json   TEXT,        -- [{label, text}]
  on_screen    TEXT,        -- suggested text overlay
  do_text      TEXT,
  dont_text    TEXT,
  trend        TEXT,        -- optional: the trend or sound to ride
  created_at   TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at   TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS p_amb_angle_act ON p_amb_angle (act_id, section_id, sort);

-- Proof. kind: meta (a tagged Meta ad, numbers live, staff only) | post (a creator's
-- post link) | typed (numbers typed by the team) | upload (a file in R2) | inspo
-- (another brand's post, never numbers).
CREATE TABLE IF NOT EXISTS p_amb_proof (
  id         TEXT PRIMARY KEY,
  act_id     TEXT NOT NULL,
  angle_id   TEXT NOT NULL,
  kind       TEXT NOT NULL,
  ad_id      TEXT,
  url        TEXT,
  file_key   TEXT,
  thumb      TEXT,          -- data URI or URL for a still, optional
  who        TEXT,          -- creator or brand name
  views      INTEGER,
  sales      REAL,
  note       TEXT,
  shown      INTEGER NOT NULL DEFAULT 1,
  sort       INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS p_amb_proof_angle ON p_amb_proof (angle_id, sort);
CREATE INDEX IF NOT EXISTS p_amb_proof_ad ON p_amb_proof (ad_id);
-- Ambassadors: editable text for the one-page brief PDF, per brand (2026-09-16).
ALTER TABLE p_amb_brand ADD COLUMN pdf_json TEXT;
-- amb-003 (2026-10-06): attention coaching per angle, guide per brand.
ALTER TABLE p_amb_angle ADD COLUMN visual_hook TEXT;
ALTER TABLE p_amb_angle ADD COLUMN rehook TEXT;
ALTER TABLE p_amb_angle ADD COLUMN why TEXT;
ALTER TABLE p_amb_angle ADD COLUMN inspo_json TEXT;
ALTER TABLE p_amb_brand ADD COLUMN guide_json TEXT;
-- Studio (2026-09-26): AI makes the whole ad, people approve or fix only what they want.
-- One row per ad. Images live in R2 (binding MEDIA) under studio/<act>/<id>/<kind>.png.
CREATE TABLE IF NOT EXISTS p_studio_ad (
  id           TEXT PRIMARY KEY,            -- 24 hex; also the public image address, so unguessable
  act_id       TEXT NOT NULL,
  parent_id    TEXT,                        -- the ad this was redone from
  status       TEXT NOT NULL DEFAULT 'review', -- review | approved | deleted
  spec_json    TEXT NOT NULL,               -- product, who, headline, subline, cta, art, look, style
  prompt       TEXT,                        -- exactly what the image model was asked
  model        TEXT,
  full_w       INTEGER, full_h INTEGER,     -- size of what the model returned (shown cropped to 4:5)
  has_plate    INTEGER NOT NULL DEFAULT 0,  -- the picture with the words erased, made on first Edit
  layers_json  TEXT,                        -- the text boxes (found on first Edit, then as the editor saved them)
  has_final    INTEGER NOT NULL DEFAULT 0,  -- an edited export from the editor
  cost         REAL NOT NULL DEFAULT 0,     -- estimated USD spent on this ad so far
  created_by   TEXT,
  created_at   TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at   TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS p_studio_ad_act ON p_studio_ad (act_id, status, created_at);

-- Studio settings. The image AI key lives here because Cole connects it from the Studio
-- screen itself; the API never sends it back to the browser, only whether one is set.
CREATE TABLE IF NOT EXISTS p_studio_cfg (
  key        TEXT PRIMARY KEY,
  value      TEXT,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
-- Studio batches (2026-09-27): Studio works the way the team briefs. One batch = one test in the
-- Mobius framework (Angle, Concept, What We're Testing) with numbered lines; one ad per line.
CREATE TABLE IF NOT EXISTS p_studio_batch (
  id          TEXT PRIMARY KEY,
  act_id      TEXT NOT NULL,
  num         TEXT,                 -- the Asana batch number, so ads can be named "231-1 | ..."
  br_batch_id TEXT,                 -- p_br_batch row it came from, when picked from Asana
  name        TEXT,
  brief_json  TEXT NOT NULL,        -- {angle, why, concept, testing, lines:[{text, inspo:[url]}]}
  setup_json  TEXT,                 -- {products:[{title,handle}], images:[url], swipe:[url], exact}
  plan_json   TEXT,                 -- the art director's plan, one entry per line (editable)
  status      TEXT NOT NULL DEFAULT 'draft',  -- draft | planned | made | archived
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS p_studio_batch_act ON p_studio_batch (act_id, status, updated_at);
ALTER TABLE p_studio_ad ADD COLUMN batch_id TEXT;
ALTER TABLE p_studio_ad ADD COLUMN line INTEGER;
ALTER TABLE p_studio_ad ADD COLUMN check_json TEXT;   -- the product check: {ok, issue}

-- Season (2026-10-05): see migrations/season-001.sql
-- Season (2026-10-05): the BFCM plan lives in Locus, not in the standalone Q4 Playbook.
-- One row per brand per phase; a brand with no rows shows the season template.
CREATE TABLE IF NOT EXISTS p_season_phase (
  act_id     TEXT NOT NULL,
  season     TEXT NOT NULL DEFAULT '2026',
  key        TEXT NOT NULL,              -- early | access | bf | planb | drop | xmas | gift | boxing | ny | vday | anything custom
  name       TEXT NOT NULL,
  start      TEXT,                       -- YYYY-MM-DD
  end        TEXT,
  grp        TEXT NOT NULL DEFAULT 'nov',-- nov | bf | dec | late | vday (board column + colour)
  who        TEXT,                       -- who gets it
  offer      TEXT,                       -- the deal, one line
  detail     TEXT,                       -- mechanics and fine print
  status     TEXT NOT NULL DEFAULT 'missing', -- missing | draft | locked | skip
  sort       INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (act_id, season, key)
);
-- The call sheet (goal, last year, cutoffs, gift cards ...) plus settings (shape, strategist, in_season).
CREATE TABLE IF NOT EXISTS p_season_answer (
  act_id     TEXT NOT NULL,
  season     TEXT NOT NULL DEFAULT '2026',
  key        TEXT NOT NULL,
  value      TEXT,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (act_id, season, key)
);
-- What is due. Derived tasks (briefs, built, loaded, live ...) are computed from the phase
-- dates; a row here only exists once someone ticks, renames or re-dates one, or adds a custom task.
CREATE TABLE IF NOT EXISTS p_season_task (
  act_id     TEXT NOT NULL,
  season     TEXT NOT NULL DEFAULT '2026',
  id         TEXT NOT NULL,              -- "<phase>:<kind>" for derived, "c:<hex>" for custom
  phase_key  TEXT,
  kind       TEXT,
  name       TEXT,
  due        TEXT,
  owner      TEXT,
  done       INTEGER NOT NULL DEFAULT 0,
  done_by    TEXT,
  done_at    TEXT,
  custom     INTEGER NOT NULL DEFAULT 0,
  note       TEXT,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (act_id, season, id)
);
-- The read-only client link for a brand's season.
CREATE TABLE IF NOT EXISTS p_season_share (
  act_id     TEXT NOT NULL,
  season     TEXT NOT NULL DEFAULT '2026',
  token      TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (act_id, season)
);

-- Season desk (2026-10-06): see migrations/season-002.sql
-- Season desk (2026-10-06): three check-ins a day over the weekend, graded against the ladder.
CREATE TABLE IF NOT EXISTS p_season_checkin (
  act_id   TEXT NOT NULL,
  season   TEXT NOT NULL DEFAULT '2026',
  date     TEXT NOT NULL,          -- YYYY-MM-DD, the brand's local day
  slot     TEXT NOT NULL,          -- 8am | 4pm | 12am
  roas     REAL,                   -- trailing 3-hour blended MER at the time of the check
  mer_day  REAL,                   -- today so far
  revenue  REAL,
  spend    REAL,
  verdict  TEXT,                   -- what the ladder said
  action   TEXT,                   -- what we did, one line
  by       TEXT,
  at       TEXT,
  PRIMARY KEY (act_id, season, date, slot)
);
-- First seconds (2026-10-06, Cole): a bank of ways to open a video per brand, and two alternate
-- openers per idea. hooks_json: [{title, how, kind: 'shared'|'brand', url, clip}]; alt_hooks_json: [string].
ALTER TABLE p_amb_brand ADD COLUMN hooks_json TEXT;
ALTER TABLE p_amb_angle ADD COLUMN alt_hooks_json TEXT;

-- Scenarios (2026-10-06): the lead-gen and ROAS calculators, inside Locus, saved per brand.
-- Replaces the Q4 Playbook's "Lead Gen Value Calculator" (Tools tab) and sits beside the
-- public ROAS calculator at /roas-calculator (which stays as the free tool).
CREATE TABLE IF NOT EXISTS p_scenario (
  id          TEXT PRIMARY KEY,            -- 'sc_' + 10 hex
  act_id      TEXT NOT NULL,               -- 'all' for agency-wide
  kind        TEXT NOT NULL,               -- leads | roas
  name        TEXT NOT NULL,
  inputs_json TEXT NOT NULL,               -- the whole input set, calculator-specific
  note        TEXT,                        -- where the numbers came from, in words
  created_by  TEXT,
  updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS p_scenario_act ON p_scenario(act_id, kind, updated_at);

-- The merchant's own store report after the Shopify install (2026-10-07): one stable token per
-- store, opened at profit/?store=<token>. Also created on first use by storeViewToken().
CREATE TABLE IF NOT EXISTS p_store_view (
  token      TEXT PRIMARY KEY,
  shop       TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Saved dashboards (the hub, 2026-10-07): a dashboard the team asked for in chat and keeps.
-- The Strategist writes the spec, Locus draws it live, account-health posts it to Slack on
-- its schedule. Also created on first use by dashboard.js ensureDash().
CREATE TABLE IF NOT EXISTS p_dashboard (
  id          TEXT PRIMARY KEY,
  act_id      TEXT,
  name        TEXT NOT NULL,
  for_who     TEXT,
  spec_json   TEXT NOT NULL,
  schedule    TEXT,
  channel     TEXT,
  pinned      INTEGER NOT NULL DEFAULT 1,
  created_by  TEXT,
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at  TEXT NOT NULL DEFAULT (datetime('now')),
  last_posted TEXT,
  team_only   INTEGER NOT NULL DEFAULT 0   -- dash-002 (2026-12-01): never shown to a client; every report layout
);

-- Public snapshot links (2026-10-09): one frozen card or page from Locus's Export menu, opened without a login at
-- profit/s.html?t=<token>. Also created on first use by src/snapshot.js ensureSnap().
CREATE TABLE IF NOT EXISTS p_snapshot (
  token       TEXT PRIMARY KEY,
  act_id      TEXT NOT NULL,
  kind        TEXT NOT NULL DEFAULT 'card',
  title       TEXT NOT NULL,
  page        TEXT,
  html        TEXT NOT NULL,
  css         TEXT,
  meta_json   TEXT,
  created_by  TEXT,
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  expires_at  TEXT,
  revoked     INTEGER NOT NULL DEFAULT 0,
  views       INTEGER NOT NULL DEFAULT 0,
  last_view   TEXT
);
CREATE INDEX IF NOT EXISTS p_snapshot_act ON p_snapshot (act_id, created_at);
ALTER TABLE p_amb_brand ADD COLUMN board_mode TEXT NOT NULL DEFAULT 'picked';
ALTER TABLE p_amb_brand ADD COLUMN board_n INTEGER NOT NULL DEFAULT 20;
ALTER TABLE p_amb_brand ADD COLUMN board_json TEXT;
ALTER TABLE p_amb_brand ADD COLUMN board_at TEXT;
ALTER TABLE p_amb_brand ADD COLUMN board_sort TEXT NOT NULL DEFAULT 'orders';

ALTER TABLE p_amb_proof ADD COLUMN section_id TEXT;
ALTER TABLE p_amb_proof ADD COLUMN board_sort INTEGER;
ALTER TABLE p_amb_brand ADD COLUMN skip_json TEXT;
ALTER TABLE p_amb_brand ADD COLUMN checklist_json TEXT;
-- amb-010 (2026-12-07, Creator Hub v3 Week Cards; also added at runtime by src/amb.js ensureV3)
ALTER TABLE p_amb_brand ADD COLUMN week_next_json TEXT;
ALTER TABLE p_amb_brand ADD COLUMN vault_json TEXT;
ALTER TABLE p_amb_brand ADD COLUMN vault_at TEXT;
ALTER TABLE p_amb_angle ADD COLUMN kind TEXT;
ALTER TABLE p_amb_angle ADD COLUMN close_line TEXT;

-- Client report pages (2026-11-19): a hand-built page for a client on a public link, profit/r.html?t=<token>.
-- Also created on first use by src/clientpage.js ensure(). Upsert by slug keeps the token (and the link) stable.
CREATE TABLE IF NOT EXISTS p_client_page (
  token       TEXT PRIMARY KEY,
  slug        TEXT NOT NULL UNIQUE,
  title       TEXT NOT NULL,
  acts        TEXT NOT NULL,
  html        TEXT NOT NULL,
  created_by  TEXT,
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at  TEXT NOT NULL DEFAULT (datetime('now')),
  revoked     INTEGER NOT NULL DEFAULT 0,
  views       INTEGER NOT NULL DEFAULT 0,
  last_view   TEXT
);

-- Brand costs (2026-11-25, src/costs.js). Also created lazily by ensure() in costs.js.
-- One dated rule for one cost type. A change closes the old row (end_date) and adds a new one.
CREATE TABLE IF NOT EXISTS p_cost_rule (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  act_id       TEXT NOT NULL,
  cost         TEXT NOT NULL,                  -- shipping | product
  rule         TEXT NOT NULL,                  -- per_order | pct_revenue | per_item | weight_tier | zone
  source       TEXT NOT NULL DEFAULT 'typed',  -- typed | sheet | connection
  amount       REAL,                           -- money, or the percent for pct_revenue; NULL for table rules
  table_json   TEXT,                           -- weight_tier: [{min,max,amount}]  zone: [{zone,amount}]
  start_date   TEXT NOT NULL,                  -- YYYY-MM-DD, first day it applies
  end_date     TEXT,                           -- last day it applies; NULL = still current
  status       TEXT NOT NULL DEFAULT 'on',     -- on | off
  label        TEXT,
  notes        TEXT,
  created_by   TEXT, created_name TEXT, created_at TEXT DEFAULT (datetime('now')),
  updated_by   TEXT, updated_at TEXT DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS p_cost_rule_act ON p_cost_rule(act_id, cost, start_date);

-- Per-product cost, filled by a cost sheet upload. Dated, so a new sheet never rewrites the past. Stored, not applied yet.
CREATE TABLE IF NOT EXISTS p_product_cost (
  act_id      TEXT NOT NULL,
  sku         TEXT NOT NULL,
  title       TEXT,
  unit_cost   REAL NOT NULL,
  start_date  TEXT NOT NULL,                   -- the date this sheet's numbers take effect
  source      TEXT NOT NULL DEFAULT 'sheet',   -- sheet | connection | typed
  batch       TEXT,                            -- one id per upload
  filename    TEXT,
  uploaded_by TEXT, uploaded_name TEXT, uploaded_at TEXT DEFAULT (datetime('now')),
  PRIMARY KEY (act_id, sku, start_date)
);
CREATE INDEX IF NOT EXISTS p_product_cost_act ON p_product_cost(act_id, start_date);
