/* Offline checks for klaviyo.js listGrowthRead (Email / SMS > List growth). Klaviyo mocked.
 *   node test-listgrowth.mjs      (from account-health/worker)
 */
import assert from 'node:assert/strict';
import { useFetch, listGrowthRead, GROWTH_DAYS } from './src/klaviyo.js';

let pass = 0, fail = 0;
const ok = async (name, fn) => { try { await fn(); pass++; console.log('ok  ', name); } catch (e) { fail++; console.log('FAIL', name, '\n    ', e.message); } };
const J = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
let FORMS = 'ok';
const seen = [];
useFetch(async (url, init = {}) => {
  const u = new URL(url); const body = init.body ? JSON.parse(init.body) : null; seen.push({ path: u.pathname, body, rev: init.headers.revision });
  if (u.pathname === '/api/metrics/') return J({ data: [{ id: 'SUB', attributes: { name: 'Subscribed to Email Marketing', integration: { name: 'Klaviyo' } } }, { id: 'SMS', attributes: { name: 'Subscribed to SMS Marketing', integration: { name: 'Klaviyo' } } }] });
  if (u.pathname === '/api/metric-aggregates/') {
    const a = body.data.attributes; assert.deepEqual(a.by, ['Method']);
    const dates = ['2026-12-09', '2026-12-10'];
    if (a.metric_id === 'SUB') return J({ data: { attributes: { dates, data: [{ dimensions: ['Klaviyo Form'], measurements: { count: [10, 12] } }, { dimensions: ['Shopify Checkout'], measurements: { count: [3, 0] } }, { dimensions: ['API'], measurements: { count: [0, 0] } }] } } });
    return J({ data: { attributes: { dates, data: [{ dimensions: [''], measurements: { count: [2, 1] } }] } } });
  }
  if (u.pathname === '/api/forms/') {
    if (FORMS === 'refuse') return J({ errors: [{ detail: 'You do not have permission' }] }, 403);
    return J({ data: [{ id: 'F1', attributes: { name: 'Welcome popup', status: 'live', ab_test: true, created_at: '2026-01-02T00:00:00Z' } }, { id: 'F2', attributes: { name: 'Footer', status: 'draft' } }] });
  }
  if (u.pathname === '/api/form-series-reports/') {
    if (FORMS === 'limit') return J({ errors: [{ detail: 'Throttled' }] }, 429);
    const a = body.data.attributes; assert.equal(a.interval, 'daily'); assert.deepEqual(a.statistics, ['viewed_form', 'submits']);
    return J({ data: { attributes: { date_times: ['2026-12-09T00:00:00', '2026-12-10T00:00:00'], results: [{ groupings: { form_id: 'F1' }, statistics: { viewed_form: [100, 200], submits: [5, 8] } }, { groupings: { form_id: 'GONE' }, statistics: { viewed_form: [4, 0], submits: [1, 0] } }] } } });
  }
  return J({ errors: [{ detail: 'not mocked ' + u.pathname }] }, 404);
});
const NOW = Date.parse('2026-12-10T18:00:00Z');

await ok('sources: subscribers a day by how they joined, empty methods dropped, a blank method named', async () => {
  const r = await listGrowthRead('pk', 'America/Chicago', NOW);
  assert.equal(r.dates.length, GROWTH_DAYS); assert.equal(r.to, '2026-12-10');
  const form = r.sources.email.find(x => x.how === 'Klaviyo Form');
  assert.equal(form.days.at(-1), 12); assert.equal(form.days.at(-2), 10);
  assert.ok(!r.sources.email.some(x => x.how === 'API'));
  assert.equal(r.sources.sms[0].how, 'Not named');
});
await ok('forms: views and submits per form, a removed form kept by id, a form with no numbers is null', async () => {
  const r = await listGrowthRead('pk', 'America/Chicago', NOW);
  const f1 = r.forms.find(f => f.id === 'F1'); assert.deepEqual(f1.views, [100, 200]); assert.deepEqual(f1.submits, [5, 8]); assert.equal(f1.ab_test, true);
  assert.equal(r.forms.find(f => f.id === 'F2').views, null);
  assert.equal(r.forms.find(f => f.id === 'GONE').status, 'removed');
  assert.deepEqual(r.form_dates, ['2026-12-09', '2026-12-10']); assert.equal(r.form_from, '2026-10-12');
  assert.equal(r.forms_error, null);
  assert.ok(seen.filter(x => x.path.startsWith('/api/form')).every(x => x.rev === '2026-04-15'));
});
await ok('a key without forms:read: the fix is said, sources still come back', async () => {
  FORMS = 'refuse'; const r = await listGrowthRead('pk', 'America/Chicago', NOW); FORMS = 'ok';
  assert.match(r.forms_error, /Forms: Read/); assert.deepEqual(r.forms, []); assert.ok(r.sources.email.length);
  assert.equal(r.keep_until, undefined);
});
await ok('a rate limit (any forms failure but the key) is kept 10 minutes, not 6 hours', async () => {
  FORMS = 'limit'; const r = await listGrowthRead('pk', 'America/Chicago', NOW); FORMS = 'ok';
  assert.match(r.forms_error, /limiting/); assert.equal(Date.parse(r.keep_until) - NOW, 10 * 60e3);
});
console.log(`listgrowth: ${pass} passed, ${fail} failed`); if (fail) process.exit(1);
