/* Offline checks for the client report link's answer (GET /api/report-view/:token, 2026-12-01 review S2 and S7):
 *   S7  clientOnlyView: what the page does not print is not in the answer either (internal ad names, preview links,
 *       the forecast, the month pacing, the whole-store sales kept "for the record", the store source line).
 *   S2  a client signed in to Locus can open the link: the route is on CLIENT_RULES in both brandguard copies, so their
 *       token no longer gets a 403 before the route runs.
 *   node test-reportview.mjs   (from profit/worker) */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { clientOnlyView, stripReportView, hideUnsetGoals } from './src/worker.js';
import { CLIENT_RULES as PROFIT_RULES } from './src/brandguard.js';
import { CLIENT_RULES as AH_RULES } from '../../account-health/worker/src/brandguard.js';

let n = 0; const ok = async (name, fn) => { await fn(); n++; console.log('PASS ', name); };

const stuffed = () => ({
  totals: { sales: 41000, all_sales: 50000, spend: 9000, mer: 4.56 }, previous: { sales: 39000, all_sales: 47000, spend: 9000 },
  store_scope: 'web', store_scope_label: 'Online store only', store_source: 'shopify', store_label: 'Store numbers: Shopify',
  forecast: { sales: 60000, spend: 12000, months: { '2026-11': { planned: true } } },
  pacing: { month: '2026-11', goal_sales: 180000, planned: true },
  ads: { top: [
    { ad_id: '1', name: 'LG-BF19-THREE-B', headline: 'The putter that fixes your stroke', preview: 'https://example.com/preview/1', campaign: 'BFCM 2026', adset: 'New people', spend: 1200 },
    { ad_id: '2', name: 'NL-CM10-VID-4', headline: '', video: true, preview: 'https://example.com/preview/2', spend: 900 }],
    standout: { name: 'LG-BF19-THREE-B', cpa: 40, spend: 1200 } },
  chart: [{ date: '2026-11-23', sales: 6000, spend: 1300 }],
});

await ok('S7: the client answer carries no internal ad name, preview link, forecast, pacing, all_sales or store line', () => {
  const d = clientOnlyView(hideUnsetGoals(stripReportView(stuffed(), 'platform')));
  const text = JSON.stringify(d);
  for (const s of ['LG-BF19-THREE-B', 'NL-CM10-VID-4', 'example.com/preview', 'BFCM 2026', 'New people', '50000', '47000', '60000', '180000', 'Store numbers']) {
    assert.ok(!text.includes(s), 'leaked: ' + s);
  }
  for (const k of ['forecast', 'pacing', 'store_label', 'store_source']) assert.ok(!(k in d), k);
  assert.ok(!('standout' in d.ads), 'the standout line goes whole (R2-1)');
  assert.equal(d.ads.top[0].name, 'The putter that fixes your stroke', 'an ad is named by what it shows');
  assert.equal(d.ads.top[1].name, 'Video ad');
  assert.equal(d.totals.sales, 41000); assert.equal(d.store_scope, 'web'); assert.equal(d.chart.length, 1, 'what the page draws stays');
  assert.equal(clientOnlyView(null), null);
});

await ok('S7: the route runs clientOnlyView on every report it answers (team preview included)', () => {
  const src = fs.readFileSync(new URL('./src/worker.js', import.meta.url), 'utf8');
  const i = src.indexOf("path.match(/^\\/api\\/report-view\\/");
  assert.ok(i > 0, 'the route');
  const body = src.slice(i, i + 4000);
  assert.ok(/if \(data\) hideUnsetGoals\(data\);\s*if \(data\) clientOnlyView\(data\);/.test(body), 'stripped after hideUnsetGoals, before the answer');
});

await ok('S2: GET /api/report-view/<token> is on CLIENT_RULES in both copies, needs no brand, and nothing near it opens', () => {
  for (const [name, rules] of [['profit', PROFIT_RULES], ['account-health', AH_RULES]]) {
    const hit = p => rules.find(r => r.m === 'GET' && (r.p ? r.p === p : r.re && r.re.test(p)));
    const r = hit('/api/report-view/0123456789abcdef0123');
    assert.ok(r, name + ': the client link opens for a signed in client');
    assert.equal(r.act, 'none', name + ': the token names the brand, not the login');
    assert.equal(hit('/api/report-view/nothex!'), undefined, name);
    assert.equal(hit('/api/report-view/0123'), undefined, name + ': a short token is not the route');
    assert.equal(rules.find(r => r.m !== 'GET' && r.re && r.re.test('/api/report-view/0123456789abcdef0123')), undefined, name + ': GET only');
  }
});

console.log(`\n${n} passed`);
