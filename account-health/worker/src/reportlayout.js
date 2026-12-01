/* The report's layout, frozen (2026-12-01, the v6 report builder). A brand's chosen report layout (a v6 p_dashboard row
 * named by brands.report_config_json.layout_id, saved from the Weekly / Monthly page) is copied onto the report's
 * data_json as data.layout = { v: 1, order } when the report is made, and again when it is sent (so a layout changed
 * between draft and send is the one the client gets). Only the order is stored: never the layout's id or a time. A sent
 * report never changes. No layout, a layout for the other period, or another brand's = no data.layout, which every
 * reader draws as today's fixed order. A lookup that FAILS (the database did not answer) is not "no layout": the
 * report keeps whatever layout it already has.
 * The shape is profit/worker/src/dashboard.js layoutFromRow (one definition, shared like cleanDates). */
import { liveLayout } from '../../../profit/worker/src/dashboard.js';

/** data.layout for this brand and period now, or null when the brand has none. Throws when the lookup fails. */
export async function frozenLayout(env, acct, period) {
  if (!acct || !acct.act_id) return null;
  return liveLayout(env, acct.act_id, period);
}

/** What to do with data.layout: { set: layout } | { clear: true } | { keep: true } (the lookup failed). */
export async function layoutChange(env, acct, period) {
  try {
    const lay = await frozenLayout(env, acct, period);
    return lay ? { set: lay } : { clear: true };
  } catch { return { keep: true }; }
}

/** Stamp (or clear) data.layout in place. A failed lookup leaves it as it was. Returns data. */
export async function stampLayout(env, acct, period, data) {
  if (!data || typeof data !== 'object') return data;
  const ch = await layoutChange(env, acct, period);
  if (ch.set) data.layout = ch.set; else if (ch.clear) delete data.layout;
  return data;
}
