// node tests/best.mjs (from profit/v6). All brands > Best sends and ads: the ranking across brands (best-model.js), the
// span from the address, a failed read listed as not counted (never a zero), the links, the menu and the router.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ok, done } from './_fixtures.mjs';
import { SPANS, spanFrom, bestAds, bestSends, leaderLine } from '../pages/all-brands/best-model.js';
import { BUILT } from '../router.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const read = f => fs.readFileSync(path.join(HERE, '..', f), 'utf8');
const A = { id: 'act_a', name: 'Alpha', slug: 'alpha', currency: 'USD' }, B = { id: 'act_b', name: 'Beta Golf', slug: 'beta-golf', currency: 'CAD' }, C = { id: 'act_c', name: 'Gamma', slug: 'gamma' };

await ok('span: Last 7 days by default, ?days=30 for Last 30 days, anything else falls back', async () => {
  assert.equal(spanFrom('').id, '7'); assert.equal(spanFrom('days=30').preset, '30d'); assert.equal(spanFrom('days=99').id, '7');
  assert.deepEqual(SPANS.map(s => s.preset), ['7d', '30d']);
});

await ok('ads: ranked by credited sales across brands, no-sale ads left out, a failed brand listed as not counted', async () => {
  const r = bestAds([
    { brand: A, state: 'ok', rows: [{ id: 1, name: 'A1', revenue: 500, spend: 100, roas: 5, purchases: 5, thumb: 't1' }, { id: 2, name: 'A2', revenue: 0, spend: 300 }, { id: 3, name: 'A3', revenue: null, spend: 20 }] },
    { brand: B, state: 'ok', rows: [{ id: 9, name: 'B9', revenue: 900, spend: 600, roas: 1.5, mediaType: 'video' }, { id: 8, name: 'B8', revenue: 500, spend: 50, roas: 10 }] },
    { brand: C, state: 'error', note: 'Meta did not answer', rows: [] },
  ], { top: 2 });
  assert.deepEqual(r.rows.map(x => x.name), ['B9', 'B8'], 'top 2 by sales; a tie goes to the better ROAS');
  assert.equal(r.count, 3);
  assert.deepEqual(r.missed, [{ name: 'Gamma', why: 'Meta did not answer' }]);
  assert.equal(r.rows[0].video, true); assert.equal(r.rows[0].cur, 'CAD');
  assert.equal(r.rows[0].href, '#/brand/beta-golf/ads/meta?ad=9');
});

await ok('sends: ranked by Klaviyo sales, unread results never ranked as $0, no Klaviyo said plainly', async () => {
  const r = bestSends([
    { brand: A, model: { sent: [{ id: 'c1', subject: 'Big sale', sales: 1200, recipients: 4000, orders: 20, sent: '2026-12-01', channel: 'email' },
      { id: 'c2', subject: 'Unread', sales: null, notRead: true }, { id: 'c3', subject: 'Zero', sales: 0 }] } },
    { brand: B, model: { sent: [{ id: 's1', name: 'Text drop', sales: 300, recipients: 1000, channel: 'sms' }] } },
    { brand: C, model: { error: 'Klaviyo not connected', noKey: true } },
  ]);
  assert.deepEqual(r.rows.map(x => x.id), ['c1', 's1']);
  assert.equal(r.rows[0].perPerson, 0.3); assert.equal(r.rows[1].channel, 'sms');
  assert.equal(r.rows[0].href, '#/brand/alpha/email/campaigns?send=c1');
  assert.deepEqual(r.missed, [{ name: 'Gamma', why: 'Klaviyo is not connected' }]);
});

await ok('sends: results Klaviyo did not return, and sends past the newest 60, are said under the card', async () => {
  const r = bestSends([
    { brand: A, model: { reason: 'Klaviyo answered but did not return results', sent: [{ id: 'c1', notRead: true, sales: null }] } },
    { brand: B, model: { covered: false, coverFrom: '2026-11-24', sent: [{ id: 's1', sales: 50, recipients: 10 }] } },
  ]);
  assert.deepEqual(r.rows.map(x => x.id), ['s1']);
  assert.deepEqual(r.missed, [{ name: 'Alpha', why: 'Klaviyo did not return results' }, { name: 'Beta Golf', why: 'only sends since Nov 24 counted, Klaviyo lists the newest 60' }]);
});

await ok('ads are always read on Triple Whale last click, whatever model a person saved', async () => {
  assert.match(read('pages/all-brands/best-reads.js'), /ads\(b, win, \{ model: 'tw_pixel' \}\)/);
});

await ok('the answer names the brand with the most winners', async () => {
  assert.equal(leaderLine([{ brand: 'Alpha' }, { brand: 'Beta' }, { brand: 'Alpha' }], 'ad'), 'Alpha has 2 of the 3 best ads.');
  assert.equal(leaderLine([{ brand: 'Alpha' }, { brand: 'Beta' }], 'send'), 'Alpha has the top send; no brand has more than one.');
  assert.equal(leaderLine([{ brand: 'Alpha' }, { brand: 'Alpha' }], 'ad'), 'All 2 best ads are Alpha\u2019s.');
  assert.equal(leaderLine([{ brand: 'A' }, { brand: 'B' }, { brand: 'A' }, { brand: 'B' }, { brand: 'C' }], 'send'), 'A and B have 2 each of the 5 best sends.');
  assert.equal(leaderLine([], 'ad'), null);
});

await ok('menu and router: All brands has Best sends and ads after Pacing; the page is built; team only', async () => {
  assert.match(read('menu.js'), /t\('pacing', 'Pacing'\), t\('best', 'Best sends and ads'\)\]/);
  assert.ok(BUILT.has('all-brands/best'));
  const page = read('pages/all-brands/best.js') + read('pages/all-brands/best-reads.js');
  assert.match(page, /canOpen\(ctx\.session\)/);
});

done('best');
