// node tests/growth.mjs (from profit/v6). Email / SMS > List growth: who joined by how they joined, cut to what Klaviyo
// returned (90 days of joins, 60 of forms), each form's sign-up rate, the sample answer, the menu and the router.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ok, done } from './_fixtures.mjs';
import { methodName, clip, sourcesIn, chartSeries, formsIn, formStars } from '../pages/email/growth-model.js';
import { BUILT } from '../router.js';
import { EMAIL_V7 } from '../menu.js';
import { sampleGet } from '../pages/email/sample.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const read = f => fs.readFileSync(path.join(HERE, '..', f), 'utf8');
const DATA = { from: '2026-12-01', to: '2026-12-04', dates: ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04'],
  sources: { email: [{ how: 'Klaviyo Form', days: [5, 6, 7, 8] }, { how: 'Popup form', days: [1, 1, 1, 1] }, { how: 'Shopify Checkout', days: [2, 0, 0, 2] }, { how: 'Not named', days: [0, 0, 1, 0] }] },
  form_dates: ['2026-12-03', '2026-12-04'],
  forms: [{ id: 'a', name: 'Popup', status: 'live', views: [100, 300], submits: [10, 20] }, { id: 'b', name: 'Footer', status: 'live', views: [200, 200], submits: [2, 2] },
    { id: 'c', name: 'Old', status: 'draft', views: null, submits: null }] };

await ok('methods: same-meaning Klaviyo methods are one plain line, an unknown keeps its name, a blank says so', () => {
  assert.equal(methodName('Klaviyo Form'), 'Sign-up forms'); assert.equal(methodName('Shopify Checkout'), 'Checkout');
  assert.equal(methodName('API'), 'Other apps (API)'); assert.equal(methodName('Not named'), 'Not named by Klaviyo'); assert.equal(methodName('Zebra'), 'Zebra');
  assert.equal(methodName('Platform'), 'Platform'); assert.equal(methodName('WhatsApp'), 'WhatsApp'); assert.equal(methodName('Double Opt-In'), 'Double Opt-In');
  assert.equal(clip({ from: '2026-12-02', to: '2026-12-09' }, '2026-12-01', '2026-12-04').early, false);
});
await ok('clip: the top dates cut to what Klaviyo returned, and it says so', () => {
  assert.deepEqual(clip({ from: '2026-11-01', to: '2026-12-02' }, '2026-12-01', '2026-12-04'), { from: '2026-12-01', to: '2026-12-02', cut: true, early: true });
  assert.deepEqual(clip({ from: '2026-12-02', to: '2026-12-03' }, '2026-12-01', '2026-12-04'), { from: '2026-12-02', to: '2026-12-03', cut: false, early: false });
  assert.equal(clip({ from: '2026-10-01', to: '2026-10-05' }, '2026-12-01', '2026-12-04'), null);
});
await ok('sources: forms grouped, biggest first, shares add to one, days only inside the window', () => {
  const S = sourcesIn(DATA, 'email', { from: '2026-12-02', to: '2026-12-04' });
  assert.equal(S.total, 6 + 7 + 8 + 3 + 2 + 1);
  assert.equal(S.rows[0].label, 'Sign-up forms'); assert.equal(S.rows[0].count, 24); assert.deepEqual(S.rows[0].methods, ['Klaviyo Form', 'Popup form']);
  assert.ok(Math.abs(S.rows.reduce((t, r) => t + r.share, 0) - 1) < 1e-9);
  assert.equal(S.days.length, 3); assert.equal(S.days[0].date, '2026-12-02'); assert.equal(S.days[2].parts.Checkout, 2);
  assert.equal(sourcesIn(DATA, 'sms', null).read, false);
});
await ok('chart: the four biggest ways, the rest as one, and five ways stay five', () => {
  const rows = ['a', 'b', 'c', 'd', 'e', 'f'].map(label => ({ label }));
  assert.deepEqual(chartSeries(rows), { top: ['a', 'b', 'c', 'd'], rest: ['e', 'f'] });
  assert.deepEqual(chartSeries(rows.slice(0, 5)).rest, []);
});
await ok('forms: views, sign-ups and rate in the window; a form with no numbers is Not read, never a zero', () => {
  const F = formsIn(DATA, { from: '2026-12-04', to: '2026-12-04' });
  const a = F.rows.find(r => r.id === 'a'); assert.equal(a.views, 300); assert.equal(a.submits, 20); assert.ok(Math.abs(a.rate - 20 / 300) < 1e-9);
  assert.equal(F.rows.find(r => r.id === 'c').notRead, true); assert.equal(F.rows.at(-1).id, 'c');
  assert.equal(F.views, 500); assert.equal(F.submits, 22);
  const s = formStars(F.rows); assert.equal(s.best.id, 'a'); assert.equal(s.worst.id, 'b'); assert.equal(s.most.id, 'a');
});
await ok('sample: list_growth answers in the worker shape, 90 days of joins and 60 of forms', () => {
  const d = sampleGet('/api/klaviyo?act=brand_northlake_golf&what=list_growth');
  assert.equal(d.dates.length, 90); assert.equal(d.form_dates.length, 60); assert.ok(d.sources.email.length >= 3 && d.sources.sms.length);
  assert.ok(d.forms.some(f => f.views === null));
});
await ok('wired: the List growth tab on Email / SMS, the page built, read through klaviyoFor, read only', () => {
  assert.ok(EMAIL_V7.tabs.some(t => t.id === 'growth' && t.label === 'List growth'));
  assert.ok(BUILT.has('email/growth'));
  const src = read('pages/email/growth.js');
  assert.match(src, /klaviyoFor\(ctx\.brand, 'list_growth'/);
  assert.ok(!/fetch\(/.test(src));
});
done('growth');
