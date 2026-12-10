-- Named tests (2026-12-10, account-health src/abtests.js; Hiro game plan step 8). Also made on first use (ensureTests)
-- and in account-health/worker/schema.sql, so a deploy needs no manual step. Apply by hand only to see it early:
--   npx wrangler d1 execute mobius-account-health --remote --file=profit/worker/migrations/tests-001.sql
-- p_test: one row per brand and test key (the key the Tests pages use: 'meta:<ad set id>', 'google:<campaign>|<ad group>',
-- 'tiktok:<campaign id>', 'klaviyo:<campaign id>'). question = what it answers; read_on = the day to read it; started = the
-- day it began (for the 3 day wait); takeaway + read_at + read_by when the team marks it read. A Locus record only.
CREATE TABLE IF NOT EXISTS p_test (
  id TEXT PRIMARY KEY, act_id TEXT NOT NULL, test_key TEXT NOT NULL, platform TEXT NOT NULL, level TEXT,
  object_name TEXT, question TEXT, read_on TEXT, started TEXT, takeaway TEXT, read_at TEXT, read_by TEXT,
  created_at TEXT NOT NULL, created_by TEXT, updated_at TEXT, updated_by TEXT);
CREATE UNIQUE INDEX IF NOT EXISTS p_test_key ON p_test (act_id, test_key);
