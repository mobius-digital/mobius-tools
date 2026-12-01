/* The report's layout, frozen (2026-12-01, the v6 report builder). A brand's chosen report layout (a v6 p_dashboard row
 * named by brands.report_config_json.layout_id, saved from the Weekly / Monthly page) is copied onto the report's
 * data_json as data.layout = { v: 1, id, order, frozen_at } when the report is made, and again when it is sent (so a
 * layout changed between draft and send is the one the client gets). A sent report never changes. No layout, a layout
 * for the other period, or another brand's = no data.layout, which every reader draws as today's fixed order.
 * The shape is profit/worker/src/dashboard.js layoutFromRow (one definition, shared like cleanDates). */
import { liveLayout } from '../../../profit/worker/src/dashboard.js';

/** data.layout for this brand and period now, or null. */
export async function frozenLayout(env, acct, period, now = new Date()) {
  if (!acct || !acct.act_id) return null;
  return liveLayout(env, acct.act_id, period, (now instanceof Date ? now : new Date(now)).toISOString()).catch(() => null);
}

/** Stamp (or clear) data.layout in place. Returns data. */
export async function stampLayout(env, acct, period, data, now) {
  if (!data || typeof data !== 'object') return data;
  const lay = await frozenLayout(env, acct, period, now);
  if (lay) data.layout = lay; else delete data.layout;
  return data;
}
