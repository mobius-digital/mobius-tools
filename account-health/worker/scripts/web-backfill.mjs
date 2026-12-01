/* ONLINE STORE SPLIT: backfill + redraw the unsent reports (2026-12-01, B-web). RUN ONLY AFTER both workers carrying
 * the split (profit shopsync.js + account-health reportData + makeReport's carry-over of the call's lines) are merged
 * and deployed from main, account-health FIRST (its hourly tick writes the split too; an old tick finishing a day
 * leaves the day's split unstamped, which the reports then skip).
 *
 *   node scripts/web-backfill.mjs            dry run: lists what it would do, writes nothing, calls no write route
 *   node scripts/web-backfill.mjs --go       does it
 *
 * Needs (all from the environment, nothing is stored in this public repo):
 *   LOCUS_TOKEN   an OWNER session token (Bearer), as the Locus MCP uses
 *   PROFIT_URL    the profit worker origin      (POST /api/shopify/orders-sync is owner only)
 *   AH_URL        the account-health worker origin (POST /api/report-generate)
 *   wrangler login (reads go to the live D1 through scripts/d1rest.mjs, SELECT only)
 *
 * Step 1, every brand with the Shopify app connected: POST /api/shopify/orders-sync?act=<brand>&days=59,
 *   again with &from=<resume_from> while it answers resume_from (a busy store takes a few calls). This writes the
 *   web_* columns for the last 59 days (Shopify's orders read is 60 days). A store that fails or does not finish is
 *   listed and its brand is left out of Step 2.
 * Step 2, every UNSENT weekly and monthly report (status draft or handled; never sent, never skipped) whose period
 *   starts inside the last 59 days (an older one cannot be read on the online store, so redrawing it gains nothing):
 *   POST /api/report-generate {act, period, start}. The call's "This week" and "Need from you" lines ride over the
 *   redraw (makeReport, review M1). NOT redrawn, listed for Cole instead:
 *     a report whose How we read it is APPROVED (redrawing would drop it back to a draft);
 *   Redrawn and listed for Cole to check: a report whose read is DRAFTED (written or edited, not approved): its text
 *   stays as it was while the numbers under it change, so it may quote the old every-channel sales.
 *   Note: report-generate also rewrites the team-only talking points (one model call per report) and refreshes the
 *   report's internal Slack draft card when it has one, exactly as the Regenerate button does. It never sends.
 */
import { remoteEnv } from './d1rest.mjs';

const go = process.argv.includes('--go');
const { LOCUS_TOKEN, PROFIT_URL, AH_URL } = process.env;
if (go && (!LOCUS_TOKEN || !PROFIT_URL || !AH_URL)) { console.error('Set LOCUS_TOKEN, PROFIT_URL and AH_URL first.'); process.exit(1); }
const env = await remoteEnv();
const q = async (sql, ...a) => (await env.DB.prepare(sql).bind(...a).all()).results;
const post = async (base, path, body) => {
  const r = await fetch(base.replace(/\/$/, '') + path, { method: 'POST', headers: { Authorization: `Bearer ${LOCUS_TOKEN}`, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, body: await r.json().catch(() => ({})) };
};
const WINDOW_DAYS = 59;
const cutoff = new Date(Date.now() - (WINDOW_DAYS - 1) * 864e5).toISOString().slice(0, 10);

/* 1. Backfill the split. */
const stores = await q(`SELECT act_id, shop FROM p_shopify WHERE act_id IS NOT NULL AND uninstalled_at IS NULL AND access_token <> '' ORDER BY act_id`);
const synced = new Set(), notDone = [];
console.log(`Step 1: ${stores.length} connected stores, ${WINDOW_DAYS} days each.`);
for (const s of stores) {
  if (!go) { console.log('  would sync', s.act_id.padEnd(26), s.shop); synced.add(s.act_id); continue; }
  let from = null, n = 0;
  for (;;) {
    const r = await post(PROFIT_URL, `/api/shopify/orders-sync?act=${encodeURIComponent(s.act_id)}&days=${WINDOW_DAYS}${from ? `&from=${from}` : ''}`);
    n++;
    if (r.status !== 200 || !r.body.ok) { notDone.push(`${s.act_id}: failed (${r.status} ${r.body.error || ''})`); console.log('  FAILED', s.act_id, r.status, r.body.error || ''); break; }
    if (r.body.resume_from) {
      if (r.body.resume_from !== from && n < 30) { from = r.body.resume_from; continue; }
      notDone.push(`${s.act_id}: NOT FINISHED, resume from ${r.body.resume_from}`);
      console.log('  NOT FINISHED', s.act_id.padEnd(26), `resume from ${r.body.resume_from} after ${n} call(s)`);
      break;
    }
    synced.add(s.act_id);
    console.log('  synced', s.act_id.padEnd(26), `${r.body.order_days} days in ${n} call(s)`);
    break;
  }
}

/* 2. Redraw the unsent reports the split can cover, on brands whose sync finished. */
const reps = await q(`SELECT r.act_id, r.period, r.period_start, r.status, rr.status AS read_status
  FROM reports r LEFT JOIN p_report_read rr ON rr.act_id = r.act_id AND rr.period = r.period AND rr.period_start = r.period_start
  WHERE r.status IN ('draft', 'handled') AND r.period_start >= ?1 ORDER BY r.act_id, r.period, r.period_start`, cutoff).catch(() => []);
const held = [], check = [], skipped = [];
console.log(`\nStep 2: ${reps.length} unsent reports starting ${cutoff} or later.`);
for (const r of reps) {
  const tag = `${r.act_id} ${r.period} ${r.period_start}`;
  if (r.read_status === 'approved') { held.push(tag); console.log('  HELD (read approved)', tag); continue; }
  if (!synced.has(r.act_id)) { skipped.push(tag); console.log('  SKIPPED (store sync did not finish or no store)', tag); continue; }
  if (r.read_status === 'drafted') check.push(tag);
  if (!go) { console.log('  would redraw', tag); continue; }
  const res = await post(AH_URL, '/api/report-generate', { act: r.act_id, period: r.period, start: r.period_start });
  console.log(res.status === 200 && res.body.ok ? '  redrawn' : `  FAILED ${res.status} ${res.body.error || ''}`, tag);
}
const list = (title, rows) => { if (rows.length) console.log(`\n${title} (${rows.length}):\n  ${rows.join('\n  ')}`); };
list('Stores whose sync did not finish (their reports were not redrawn)', notDone);
list('For Cole: NOT redrawn because the read is already approved', held);
list('For Cole: redrawn, but the drafted read may quote the old every-channel numbers; check it before approving', check);
list('Not redrawn: the brand has no finished store sync', skipped);
if (!go) console.log('\nDry run. Add --go to do it.');
