-- Report layouts (2026-12-01, the v6 report builder): a dashboard row a client never sees. Every report layout
-- (spec v 6) is saved with team_only = 1; a v5 dashboard may be marked team only too. dashboard.js ensureDash()
-- also adds the column on first use (once per isolate), so code that names it never meets a table without it.
-- Apply by hand: npx.cmd wrangler d1 execute mobius-account-health --remote --file=migrations/dash-002.sql
ALTER TABLE p_dashboard ADD COLUMN team_only INTEGER NOT NULL DEFAULT 0;
