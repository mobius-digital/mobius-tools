/* ONLINE STORE SPLIT: backfill + redraw the unsent reports (2026-12-01, B-web). RUN ONLY AFTER both workers carrying
 * the split (profit shopsync.js + account-health reportData) are merged and deployed from main.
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
 *   web_* columns for the last 59 days (Shopify's orders read is 60 days).
 * Step 2, every UNSENT weekly and monthly report (status draft or handled; never sent, never skipped):
 *   POST /api/report-generate {act, period, start}. A report whose How we read it is already APPROVED is NOT redrawn
 *   (redrawing drops an approved read back to a draft); it is listed for Cole instead.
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

/* 1. Backfill the split. */
const stores = await q(`SELECT act_id, shop FROM p_shopify WHERE act_id IS NOT NULL AND uninstalled_at IS NULL AND access_token <> '' ORDER BY act_id`);
console.log(`Step 1: ${stores.length} connected stores, 59 days each.`);
for (const s of stores) {
  if (!go) { console.log('  would sync', s.act_id.padEnd(26), s.shop); continue; }
  let from = null, n = 0;
  for (;;) {
    const r = await post(PROFIT_URL, `/api/shopify/orders-sync?act=${encodeURIComponent(s.act_id)}&days=59${from ? `&from=${from}` : ''}`);
    n++;
    if (r.status !== 200 || !r.body.ok) { console.log('  FAILED', s.act_id, r.status, r.body.error || ''); break; }
    if (r.body.resume_from && r.body.resume_from !== from && n < 30) { from = r.body.resume_from; continue; }
    console.log('  synced', s.act_id.padEnd(26), `${r.body.order_days} days in ${n} call(s)`);
    break;
  }
}

/* 2. Redraw every unsent report on the new numbers. */
const reps = await q(`SELECT r.act_id, r.period, r.period_start, r.status, rr.status AS read_status
  FROM reports r LEFT JOIN p_report_read rr ON rr.act_id = r.act_id AND rr.period = r.period AND rr.period_start = r.period_start
  WHERE r.status IN ('draft', 'handled') ORDER BY r.act_id, r.period, r.period_start`).catch(() => []);
const held = [];
console.log(`\nStep 2: ${reps.length} unsent reports.`);
for (const r of reps) {
  const tag = `${r.act_id} ${r.period} ${r.period_start}`;
  if (r.read_status === 'approved') { held.push(tag); console.log('  HELD (read approved)', tag); continue; }
  if (!go) { console.log('  would redraw', tag); continue; }
  const res = await post(AH_URL, '/api/report-generate', { act: r.act_id, period: r.period, start: r.period_start });
  console.log(res.status === 200 && res.body.ok ? '  redrawn' : `  FAILED ${res.status} ${res.body.error || ''}`, tag);
}
if (held.length) console.log(`\nFor Cole: ${held.length} report(s) were NOT redrawn because their read is already approved:\n  ${held.join('\n  ')}`);
if (!go) console.log('\nDry run. Add --go to do it.');
