/* New customer MER in the War Room (Cole 2026-12-07): every first order counts, email and SMS included, so the War
 * Room and Home agree. The email and SMS share rides along as a note and is never taken off.
 *   node test-season-newmer.mjs      (from profit/worker) */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { newCustomerSoFar, standCall } from './src/season.js';

{
  const r = newCustomerSoFar(10000, 4000, { share: 0.25 });
  assert.equal(r.new_rev, 10000, 'email and SMS first orders are NOT taken off');
  assert.equal(r.new_rev_all, 10000);
  assert.equal(r.new_mer, 2.5, 'all first-order sales over all ad spend');
  assert.equal(r.email_share_new, 0.25, 'the share is kept for the note');
}
{
  const r = newCustomerSoFar(10000, 4000, null);
  assert.equal(r.new_mer, 2.5); assert.equal(r.email_share_new, null, 'no read: no share, never 0');
  const z = newCustomerSoFar(null, 4000, { share: 0.1 });
  assert.equal(z.new_rev, null); assert.equal(z.new_mer, null, 'no new-customer read: no number');
  assert.equal(newCustomerSoFar(5000, 0, null).new_mer, null, 'no spend: no ratio');
}
/* the ladder still decides on store MER only; new-customer MER is said in the why */
{
  const c = standCall({ soFar: { spend: 1000, mer: 3.0, new_mer: 1.6 }, last6: null, kpi: 2.5, hold: 2.0, beNew: 1.5 });
  assert.equal(c.call, 'raise'); assert.match(c.why, /New customers 1\.60x \(break-even 1\.50x\)/);
}
/* nothing in the worker subtracts the email share any more */
{
  const src = readFileSync(new URL('./src/season.js', import.meta.url), 'utf8');
  assert.ok(!/1 - \(es \? es\.share/.test(src), 'no (1 - share) adjustment left');
}
/* the ladder line is the hold line, never called break-even (the Store MER break-even is computed from costs) */
{
  const h = standCall({ soFar: { spend: 1000, mer: 2.2 }, last6: null, kpi: 2.5, hold: 2.0 });
  assert.match(h.why, /Goal 2\.50x, hold line 2\.00x\./); assert.match(h.why, /Between the hold line and the goal/);
  const c = standCall({ soFar: { spend: 1000, mer: 1.5 }, last6: null, kpi: 2.5, hold: 2.0 });
  assert.equal(c.call, 'cut'); assert.match(c.why, /Under the hold line/); assert.ok(!/break-even/.test(c.why));
}
console.log('test-season-newmer: ok');
