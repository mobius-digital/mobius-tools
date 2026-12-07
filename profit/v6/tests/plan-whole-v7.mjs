// node tests/plan-whole-v7.mjs (from profit/v6). The whole-business goal on Plan > Pace (2026-12-07): an optional
// number saved with the month's goal (PUT /api/plan total; a body without it keeps the saved one, worker tested), shown
// beside the store goal with the one plain line; progress only from channels the app reads (store sales + the store
// read's Amazon and TikTok Shop), a channel with no figure named as not read and never a $0, Whatnot always named as
// left out; the team edits it, a client sees it read only.
import assert from 'node:assert/strict';
const EM = String.fromCharCode(8212), EM_RX = new RegExp(EM);
import fs from 'node:fs';
import { ok, done, useFixtures, NL, NOW } from './_fixtures.mjs';
import { session } from '../session.js';
import { windowFor } from '../window.js';
import { wholeBusinessFrom, wholeBusiness, storeSales } from '../metrics.js';
import { goalFromAnswer, planBody, totalCheck, wholeProgress, WHOLE_LINE } from '../pages/plan/model.js';
import { samplePlanAnswer, sampleSaveGoals } from '../pages/plan/sample.js';

await ok('wholeBusinessFrom: store sales plus Amazon; TikTok Shop read at $0 is said, not counted; Whatnot left out', () => {
  const w = wholeBusinessFrom(90500, { amazon: { sales: 3200, orders: 38 }, tiktok_shop: { sales: 0, orders: 0 } });
  assert.equal(w.value, 93700);
  assert.deepEqual(w.parts.map(p => p.id), ['store', 'amazon']);
  assert.deepEqual(w.none, ['TikTok Shop']);
  assert.deepEqual(w.notRead, ['Whatnot']);
  assert.equal(w.line, 'Counts store sales and Amazon. TikTok Shop had no sales. Whatnot is not read, so left out.');
  assert.ok(!EM_RX.test(w.line), 'no em dash');
});

await ok('wholeBusinessFrom: a channel the read does not carry is not read, never a fake $0; no store read = no number', () => {
  const w = wholeBusinessFrom(1000, { amazon: { sales: null }, tiktok_shop: undefined });
  assert.equal(w.value, 1000, 'only what was read');
  assert.deepEqual(w.notRead, ['Amazon', 'TikTok Shop', 'Whatnot']);
  assert.equal(w.line, 'Counts store sales. Amazon, TikTok Shop and Whatnot are not read, so left out.');
  const none = wholeBusinessFrom(null, { amazon: { sales: 5 } });
  assert.equal(none.value, null);
  assert.ok(/not read yet/.test(none.line));
  const both = wholeBusinessFrom(100, { amazon: { sales: 10 }, tiktok_shop: { sales: 5.5 } });
  assert.equal(both.value, 115.5);
  assert.equal(both.line, 'Counts store sales, Amazon and TikTok Shop. Whatnot is not read, so left out.');
});

await ok('wholeBusiness: store sales without the include switch plus the sample store read\'s Amazon', async () => {
  await useFixtures();
  const b = session().brands.find(x => x.id === NL);
  const win = windowFor(b, { preset: '7d' }, NOW);
  const w = await wholeBusiness(b, win);
  const s = await storeSales(b, win, { compare: 'none', goal: false, breakdown: false, series: false, noInclude: true });
  assert.ok(w.value > s.value, 'more than store sales');
  assert.equal(w.parts[0].value, s.value, 'the store part is store sales');
  assert.ok(w.parts.some(p => p.id === 'amazon'), 'Amazon counted');
});

await ok('wholeProgress and totalCheck: percent and what is left; empty is fine; under the store goal is refused', () => {
  assert.deepEqual(wholeProgress(100000, { value: 45000 }), { pct: 45, left: 55000 });
  assert.deepEqual(wholeProgress(100000, { value: 120000 }), { pct: 120, left: 0 });
  assert.equal(wholeProgress(100000, { value: null }), null, 'not read: no progress, never 0%');
  assert.equal(wholeProgress(null, { value: 5 }), null, 'no goal');
  assert.equal(totalCheck('', 50000), '');
  assert.equal(totalCheck('120000', 50000), '');
  assert.ok(totalCheck('40000', 50000).includes('cannot be under the store goal'));
  assert.ok(totalCheck('abc', 50000).startsWith('Type a number'));
  assert.ok(WHOLE_LINE.startsWith('Store goal is what MER is measured on.'));
});

await ok('the goal answer carries total; the save body sends it (null clears), the store numbers unchanged', () => {
  const G = goalFromAnswer({ planned: true, goals: { sales: 60000, spend: 15000, amer: 4, total: 85000 } });
  assert.equal(G.goal.total, 85000);
  assert.equal(goalFromAnswer({ planned: true, goals: { sales: 60000, spend: 15000 } }).goal.total, null);
  const body = planBody(NL, '2026-12', { sales: 60000, spend: 15000, mer: 4, derive: 'mer', total: 85000.4 });
  assert.equal(body.total, 85000); assert.equal(body.sales, 60000); assert.equal(body.amer, 4);
  assert.equal(planBody(NL, '2026-12', { sales: 1, spend: 1, mer: 1, derive: 'mer' }).total, null, 'no total sent as null (cleared on purpose)');
});

await ok('sample world: a saved total comes back on the plan answer', () => {
  sampleSaveGoals('brand_copper_kettle_pets', '2027-01', { sales: 50000, spend: 20000, amer: 2.5, total: 70000, derive: 'mer' });
  const a = samplePlanAnswer('brand_copper_kettle_pets', '2027-01', '2026-12-07');
  assert.equal(a.goals.total, 70000);
  assert.equal(goalFromAnswer(a).goal.total, 70000);
});

await ok('Pace: the team edits the whole business goal; a client sees it read only; the line is shown beside it', () => {
  const src = fs.readFileSync(new URL('../pages/plan/pace7.js', import.meta.url), 'utf8');
  const clientPart = src.slice(src.indexOf('if (client) {'), src.indexOf('let derive = G.derive;'));
  assert.ok(clientPart.includes('wholeBox('), 'client: read only box');
  assert.ok(!clientPart.includes('field('), 'client: no input');
  assert.ok(src.includes("label: 'Whole business goal ($), optional'"), 'team: the field');
  assert.ok(src.includes('hint: WHOLE_LINE'), 'the line under the field');
  assert.ok(src.includes("if (line) box.append(h('p', { class: 'pl7-note' }, WHOLE_LINE))"), 'the line in the read only box');
});

done('plan-whole-v7');
