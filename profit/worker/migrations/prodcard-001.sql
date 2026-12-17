-- Production card v4 (2026-12-16): the card's own fields (priority, angle, testing, tags, watching, result, learning) and
-- the brief's per-ad spec, as one json column on the card. Additive and nullable: old rows read as empty. ensureWork in
-- account-health/worker/src/prodwork.js runs the same ALTER on first use, so applying this by hand is optional.
-- Apply: wrangler d1 execute mobius-account-health --remote --file profit/worker/migrations/prodcard-001.sql
ALTER TABLE p_br_batch ADD COLUMN card_json TEXT;
