/* The Triple Whale attribution sync's own SQL that must leave Locus's models alone (own tracking PR 4, 2026-12-01).
 * tw_ad_attr and tw_order_touch hold Triple Whale's rows AND Locus's own `lc:` model rows (track/worker/src/models.js)
 * side by side; the model name keeps them apart. The nightly sync replaces its window wholesale, so its DELETE must
 * skip `lc:%` or it wipes every Locus row in that window. The touch backfill's MIN(date) and the freshness MAX(date)
 * must also read Triple Whale's rows only. Kept in this small file so a node test can run the exact text
 * (worker.js does not import under node). */
export const NOT_LC = `model NOT LIKE 'lc:%'`;
export const TW_ATTR_DELETE = `DELETE FROM tw_ad_attr WHERE act_id = ?1 AND date >= ?2 AND date <= ?3 AND ${NOT_LC}`;
export const TW_TOUCH_DELETE = `DELETE FROM tw_order_touch WHERE act_id = ?1 AND date >= ?2 AND date <= ?3 AND ${NOT_LC}`;
export const TW_TOUCH_MIN = `SELECT MIN(date) d FROM tw_order_touch WHERE act_id = ?1 AND ${NOT_LC}`;
