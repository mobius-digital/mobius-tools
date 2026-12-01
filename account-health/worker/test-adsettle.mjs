/* Numbers audit NUM-2 and NUM-11 (2026-12-01): the last closed day's Meta ad rows land short because the nightly walk
 * runs before the brands' day ends; the account total by day (daily_insights) is right.
 *   node test-adsettle.mjs      (from account-health/worker)
 * Checks: adDayShort (when the hourly tick re-pulls yesterday), metaAccountCheck in the profit hub and its engine copy
 * agree and name the short day. */
import assert from 'node:assert/strict';
import { adDayShort, noteTry, AD_SETTLE_MAX_TRIES } from './src/adsettle.js';
import { metaAccountCheck } from '../../profit/worker/src/hub.js';
import { metaAccountCheck as engineCheck } from '../../engine/worker/src/ads/metamath.js';

let n = 0; const ok = (name, fn) => { fn(); n++; console.log('PASS ', name); };

ok('adDayShort: short by more than $1 and 0.5% of the account total re-pulls; cents and empty days do not', () => {
  assert.equal(adDayShort(2896.12, 3086.06), true, 'Bonk Nov 30: $190 short');
  assert.equal(adDayShort(792.10, 932.55), true, 'Grunk Nov 30: $140 short');
  assert.equal(adDayShort(3085.99, 3086.05), false, 'cents of rounding');
  assert.equal(adDayShort(null, 120), true, 'no ad rows at all for a spending day');
  assert.equal(adDayShort(0, 0), false, 'nothing spent');
  assert.equal(adDayShort(100, null), false, 'no account total to compare with');
});

ok('metaAccountCheck: the account total by day, the last sync and the short day; old and engine copies agree', () => {
  const series = [{ date: '2026-11-29', spend: 3470.02 }, { date: '2026-11-30', spend: 2896.12 }];
  const acct = [{ date: '2026-11-29', spend: 3470.05, synced_at: '2026-11-30 06:10:00' }, { date: '2026-11-30', spend: 3086.06, synced_at: '2026-12-01 18:00:00' }];
  const a = metaAccountCheck(series, acct);
  assert.deepEqual(a.short_days, ['2026-11-30']);
  assert.ok(Math.abs(a.spend - 6556.11) < 1e-6);
  assert.equal(a.synced_at, '2026-12-01 18:00:00');
  assert.deepEqual(engineCheck(series, acct), a);
  assert.equal(metaAccountCheck(series, []), null, 'no account rows: nothing to say');
});

ok('a failed re-pull is counted per account and day, capped, and a new day starts over', () => {
  const tries = {};
  assert.equal(noteTry(tries, 'act_1', '2026-11-30'), 1);
  assert.equal(noteTry(tries, 'act_1', '2026-11-30'), 2);
  assert.equal(noteTry(tries, 'act_1', '2026-11-30'), AD_SETTLE_MAX_TRIES, 'the third failure marks the day done');
  assert.equal(noteTry(tries, 'act_1', '2026-12-01'), 1, 'the next day starts at 1');
  assert.equal(noteTry(tries, 'act_2', '2026-12-01'), 1, 'per account');
});

ok('short days only inside the re-pull window: an old day is final, never "still syncing" for good', () => {
  const series = [{ date: '2026-11-20', spend: 90 }, { date: '2026-11-30', spend: 2896.12 }];
  const acct = [{ date: '2026-11-20', spend: 100, synced_at: '2026-11-21 06:00:00' }, { date: '2026-11-30', spend: 3086.06, synced_at: '2026-12-01 18:00:00' }];
  assert.deepEqual(metaAccountCheck(series, acct, '2026-11-28').short_days, ['2026-11-30']);
  assert.deepEqual(engineCheck(series, acct, '2026-11-28').short_days, ['2026-11-30']);
  assert.deepEqual(metaAccountCheck(series, acct).short_days, ['2026-11-20', '2026-11-30'], 'no since: every day, as before');
});

console.log(`\n${n} passed`);
