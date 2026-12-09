/* Offline checks for the client report link's answer (GET /api/report-view/:token, 2026-12-01 review S2 and S7):
 *   S7  clientOnlyView: what the page does not print is not in the answer either (internal ad names, preview links,
 *       the forecast, the month pacing, the whole-store sales kept "for the record", the store source line).
 *   S2  a client signed in to Locus can open the link: the route is on CLIENT_RULES in both brandguard copies, so their
 *       token no longer gets a 403 before the route runs.
 *   LAYOUT (2026-12-01, report builder): the link gets the report's layout as { v: 1, order } of link blocks only
 *       (clientLayout): a sent report's frozen order, a team preview's live order; never the id, never a private block.
 *   node test-reportview.mjs   (from profit/worker) */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { clientOnlyView, stripReportView, hideUnsetGoals } from './src/worker.js';
import { CLIENT_RULES as PROFIT_RULES } from './src/brandguard.js';
import { CLIENT_RULES as AH_RULES } from '../../account-health/worker/src/brandguard.js';
import { clientLayout } from '../v6/kit/blocks-catalog.js';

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

await ok('LAYOUT: a forged frozen layout reaches the link as exactly { v: 1, order } of shareable link blocks', () => {
  const forged = { v: 1, id: 'db_x', name: 'Agency view', team_only: 1, frozen_at: '2026-12-01', order: ['agency_margin', 'note', 'db_x', 'numbers', 'changes', 'read', 'read', 'month_pace', 'store_strip'] };
  const c = clientLayout(forged);
  assert.deepEqual(c, { v: 1, order: ['numbers', 'read'] });
  for (const s of ['agency_margin', 'note', 'db_x', 'team_only', 'Agency view', 'frozen_at']) assert.ok(!JSON.stringify(c).includes(s), s);
  assert.equal(clientLayout({ order: ['note', 'agency_margin'] }), null, 'nothing shareable = no layout key');
  assert.equal(clientLayout(undefined), null);
});

await ok('LAYOUT: the route sets data.layout from clientLayout after clientOnlyView (sent = frozen, preview = live) or deletes it', () => {
  const src = fs.readFileSync(new URL('./src/worker.js', import.meta.url), 'utf8');
  const i = src.indexOf("path.match(/^\\/api\\/report-view\\/");
  const body = src.slice(i, i + 6000);
  const a = body.indexOf('if (data) clientOnlyView(data);'), b = body.indexOf('const cl = clientLayout(lay);');
  assert.ok(i > 0 && a > 0 && b > a, 'layout handled after clientOnlyView');
  assert.match(body, /row\.status === 'sent' \? data\.layout : await liveLayout\(env, t\.act_id, row\.period\)/);
  assert.match(body, /if \(cl\) data\.layout = cl; else delete data\.layout;/);
  const cs = src.slice(src.indexOf("path === '/api/client-settings' && request.method === 'PUT'"), src.indexOf("path === '/api/cost-health-refresh'"));
  assert.match(cs, /JSON\.stringify\(noLayout\(b\.report_config\)\) : null/, 'client-settings never takes layout_id from the body');
  assert.match(cs, /json_set\(\?5, '\$\.layout_id', json_extract\(report_config_json, '\$\.layout_id'\)\)/, 'layout_id copied from the row at write time');
  const mount = src.slice(src.indexOf("path === '/api/dashboards' || path === '/api/dashboard' || path === '/api/report-layout'"));
  assert.match(mount.slice(0, 600), /client: clientScope\(request\) \|\| \(isDemo \? \{ demo: true \} : null\)/, 'a demo session is a client for report layouts');
});

await ok('LAYOUT: both brandguard copies hand a client a sent report\'s layout as its order only, and never a report layout dashboard', () => {
  for (const [name, rules] of [['profit', PROFIT_RULES], ['account-health', AH_RULES]]) {
    const one = rules.find(r => r.m === 'GET' && r.p === '/api/report');
    const out = one.post({ status: 'sent', data: { layout: { v: 1, id: 'db_0123456789', frozen_at: 'x', order: ['read', 'numbers'] } } });
    assert.deepEqual(out.data.layout, { v: 1, order: ['read', 'numbers'] }, name);
    /* the in-app page keeps page-only blocks, drops private and unknown keys, puts the top pair first */
    const page = one.post({ status: 'sent', data: { layout: { v: 1, id: 'db_x', order: ['changes', 'agency_margin', 'note', 'db_x', 'numbers', 'store_strip', 'month_pace', 'changes', 42] } } });
    assert.deepEqual(page.data.layout, { v: 1, order: ['numbers', 'changes', 'store_strip', 'month_pace'] }, name);
    assert.ok(!('layout' in one.post({ status: 'sent', data: { layout: { v: 1, order: ['note', 'agency_margin', 'nope'] } } }).data), name + ': nothing left = no layout key');
    /* a layout key that is not a usable object with an order is deleted, falsy values included */
    for (const bad of [null, 0, '', false, 'read', ['read'], {}, { order: 'read' }, { v: 1 }]) assert.ok(!('layout' in one.post({ status: 'sent', data: { layout: bad } }).data), name + ': bad layout ' + JSON.stringify(bad) + ' is deleted');
    const dash = rules.find(r => r.m === 'GET' && r.p === '/api/dashboard');
    assert.equal(dash.post({ id: 'db_1', spec: { v: 6 } }).__deny, 404, name);
    assert.equal(dash.post({ id: 'db_1', team_only: true, spec: {} }).__deny, 404, name);
    assert.equal(dash.post({ id: 'db_1', spec: { blocks: [] } }).id, 'db_1', name);
    const list = rules.find(r => r.m === 'GET' && r.p === '/api/dashboards').postIds(new Set(['brand_a']))({ report_layout_id: 'db_1', dashboards: [{ act: 'brand_a', spec: { v: 6 } }, { act: 'brand_a', team_only: true, spec: {} }, { act: 'brand_a', spec: {} }, { act: 'brand_b', spec: {} }] });
    assert.equal(list.dashboards.length, 1, name); assert.ok(!('report_layout_id' in list), name);
    assert.ok(!rules.some(r => r.p === '/api/report-layout'), name + ': report-layout is not a client route');
    assert.ok(rules.find(r => r.m === 'PUT' && r.p === '/api/dashboard').deny({ spec: { v: 6 } }), name);
  }
});

await ok('DAILY (2026-12-09): GET /api/daily-view/<token> forwards only the token and a checked date to account-health, with no sign-in', () => {
  const src = fs.readFileSync(new URL('./src/worker.js', import.meta.url), 'utf8');
  const i = src.indexOf("path.match(/^\\/api\\/daily-view\\/([a-f0-9]{16,})$/)");
  assert.ok(i > 0 && i < src.indexOf('PROXY_PATHS.has(path)'), 'public, above the signed-in proxy');
  const body = src.slice(i, i + 900);
  assert.match(body, /`\$\{AUTH_WORKER\}\/api\/daily-view\/\$\{dvm\[1\]\}/);
  assert.match(body, /\/\^\\d\{4\}-\\d\{2\}-\\d\{2\}\$\/\.test\(date\)/, 'only a YYYY-MM-DD date passes through');
  assert.ok(!/Authorization/.test(body), 'the caller\'s sign-in is never forwarded');
  for (const [name, rules] of [['profit', PROFIT_RULES], ['account-health', AH_RULES]]) {
    const r = rules.find(x => x.m === 'GET' && x.re && x.re.test('/api/daily-view/0123456789abcdef0123'));
    assert.ok(r && r.act === 'none', name + ': a signed in client can open the daily link');
  }
});

console.log(`\n${n} passed`);
