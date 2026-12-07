-- 2026-12-07 Creator Hub v3: the Week Card. Reference only: src/amb.js ensureV3() adds these on first use, so nothing
-- has to run before a deploy (each ALTER fails harmlessly once the column exists).
--   week_next_json  next week's drafted card, beside the live one (week_json); POST /api/amb/week/publish moves it live
--   vault_json / vault_at  the hub's "Best ads in our account": top Meta video ads by Triple Whale orders, 90 days, ids + rank
--   kind  'script' marks an idea as a script (a "Script" badge on the hub); close_line  the idea's last line
ALTER TABLE p_amb_brand ADD COLUMN week_next_json TEXT;
ALTER TABLE p_amb_brand ADD COLUMN vault_json TEXT;
ALTER TABLE p_amb_brand ADD COLUMN vault_at TEXT;
ALTER TABLE p_amb_angle ADD COLUMN kind TEXT;
ALTER TABLE p_amb_angle ADD COLUMN close_line TEXT;
