// node tests/reports-audit.mjs (from profit/v6). The 12-06 audit fixes on Reports: pace in plain words (overspending is
// never "ahead"), the Email row kept out of the sum when it overlaps, "Other spend" named, Sale recaps from real sales.
import assert from 'node:assert/strict';
import { ok, done } from './_fixtures.mjs';
import { paceWords, withEmailRow, channelSpendRows, CHANNEL_NAME, recapRows, merRuleText } from '../pages/reports/model.js';

await ok('paceWords: spend running ahead is "Over budget pace" (warn), never "ahead"', async () => {
  const s = paceWords('spend', 700, 1000, 0.5);
  assert.match(s.text, /^Over budget pace: 70% of the budget spent with 50% of the month gone\.$/);
  assert.equal(s.tone, 'warn');
  assert.ok(!/ahead/i.test(s.text));
  assert.match(paceWords('spend', 300, 1000, 0.5).text, /^Under budget/);
  assert.match(paceWords('spend', 510, 1000, 0.5).text, /^On budget/);
});

await ok('paceWords: sales ahead is good, behind is warn, no plan is null', async () => {
  assert.equal(paceWords('sales', 700, 1000, 0.5).tone, 'good');
  assert.match(paceWords('sales', 300, 1000, 0.5).text, /^Behind plan: 30% of the plan/);
  assert.equal(paceWords('sales', 300, null, 0.5), null);
  assert.equal(paceWords('sales', null, 1000, 0.5), null);
});

await ok('withEmailRow: email is Klaviyo credits, its own line, never in the channel sum (frozen and live alike)', async () => {
  const a = withEmailRow([{ id: 'meta', revenue: 100 }], { value: 40 });
  assert.ok(a.credit.some(c => c.id === 'email' && c.revenue === 40 && c.label === 'Klaviyo credits'));
  assert.deepEqual(a.outside, ['amazon', 'email']);
  /* a live report's email row is Klaviyo's own count too (hub.js), so it stays out of the total */
  const b = withEmailRow([{ id: 'meta', revenue: 100 }, { id: 'email', label: 'Email', revenue: 30 }], { value: 40 });
  assert.equal(b.credit.filter(c => c.id === 'email').length, 1);
  assert.equal(b.credit.find(c => c.id === 'email').label, 'Klaviyo credits');
  assert.deepEqual(b.outside, ['amazon', 'email']);
  assert.equal(CHANNEL_NAME.email, 'Klaviyo credits');
  assert.deepEqual(withEmailRow([], { value: 0 }).outside, ['amazon'], 'no $0 email row');
});

await ok('merRuleText: the Store MER sentence follows the Amazon / TikTok Shop switch', async () => {
  assert.equal(merRuleText([]), 'Store MER is online store sales over ad spend on every platform.');
  assert.match(merRuleText(['amazon']), /^Store MER is online store sales plus Amazon sales over ad spend/);
  assert.match(merRuleText(['amazon', 'tiktok_shop']), /plus Amazon and TikTok Shop sales over ad spend/);
  assert.ok(!/over all ad spend/.test(merRuleText([])));
});

await ok('channelSpendRows: the gap row is named, never mapped to Custom ad spend', async () => {
  const rows = channelSpendRows({ breakdown: { rows: [{ id: 'meta', label: 'Meta', value: 50 }, { id: 'other', label: 'Other', value: 7 }, { id: 'x', label: 'X', value: 2, negative: true }] } });
  assert.deepEqual(rows.map(r => r.label), ['Meta', 'Spend not matched to a platform']);
  assert.equal(CHANNEL_NAME.extra, 'Custom ad spend (Brand settings)');
});

await ok('recapRows: real numbers, null (never $0) when missing, overlaps and partial windows said', async () => {
  const rows = recapRows([
    { event: { key: 'e1', name: 'BF', start: '2026-11-26', end: '2026-11-30', overlaps: ['CM'] }, result: { state: 'ok', sales: { value: 5000 }, spend: { value: 1000 }, mer: { value: 5 } } },
    { event: { key: 'e2', name: 'CM', start: '2026-11-30' }, result: { state: 'error', stateNote: 'down', sales: null } },
    { event: { key: 'e3', name: 'Week', start: '2026-12-01', end: '2026-12-07' }, result: { state: 'ok', clipped: true, sales: { value: null }, spend: { value: NaN } } },
  ]);
  assert.equal(rows[0].sales, 5000); assert.equal(rows[0].mer, 5);
  assert.match(rows[0].note, /Shared days with CM/);
  assert.equal(rows[1].to, '2026-11-30');
  assert.equal(rows[1].sales, null);
  assert.match(rows[1].note, /did not load: down/);
  assert.equal(rows[2].spend, null, 'NaN is never shown');
  assert.match(rows[2].note, /through yesterday/);
  assert.deepEqual(recapRows([]), []);
});

done('reports-audit.mjs');
