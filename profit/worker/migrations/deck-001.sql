-- The monthly deck's speaker notes (2026-12-10, account-health src/reportdeck.js; Hiro game plan step 10). Also made on
-- first use (ensureDeck) and in account-health/worker/schema.sql, so a deploy needs no manual step. Apply by hand only to see it early:
--   npx wrangler d1 execute mobius-account-health --remote --file=profit/worker/migrations/deck-001.sql
-- p_report_deck: one row per brand and report. notes_json = what the slides say (AI or a person's edit, { slide: text });
-- org_id = the workspace, as on the automations tables. ai_json = the AI's last notes; edited_json = the slides a person changed (a rewrite keeps those). Team only, never sent.
CREATE TABLE IF NOT EXISTS p_report_deck (
  act_id TEXT NOT NULL, org_id TEXT NOT NULL DEFAULT 'default', period TEXT NOT NULL, period_start TEXT NOT NULL, notes_json TEXT, ai_json TEXT, edited_json TEXT,
  notes_at TEXT, edited_at TEXT, edited_by TEXT, updated_at TEXT, PRIMARY KEY (act_id, period, period_start));
