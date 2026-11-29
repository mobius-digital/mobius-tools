/* The one clock (platform/time.js): clock change days, the edges of a day, a zone east of UTC, a bad zone, every
   window choice, today marked partial, and the change log's day to instant rule. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TEAM_TZ, safeTz, dayIn, clockIn, brandClock, dayBoundsUtc, soFar, windowOf, windowFor, instantRange, clockNote, rangeLabel, CHOICES, isDay } from '../../src/platform/time.js';

const H = 36e5;
const at = iso => new Date(iso);

test('the team clock is typed once and a bad zone falls back to it', () => {
  assert.equal(TEAM_TZ, 'America/Chicago');
  assert.equal(safeTz('Not/AZone'), TEAM_TZ);
  assert.equal(safeTz(''), TEAM_TZ);
  assert.equal(safeTz(null), TEAM_TZ);
  assert.equal(safeTz('Asia/Tokyo'), 'Asia/Tokyo');
  assert.equal(dayIn('Not/AZone', at('2026-11-28T03:00:00Z')), '2026-11-27');
  assert.equal(clockIn('Not/AZone', at('2026-11-28T03:00:00Z')).tz, TEAM_TZ);
});

test('23:30 and 00:30 on the brand clock fall on the right days', () => {
  // 23:30 Central on Nov 27 is 05:30 UTC on Nov 28; 00:30 Central on Nov 28 is 06:30 UTC.
  assert.equal(dayIn('America/Chicago', at('2026-11-28T05:30:00Z')), '2026-11-27');
  assert.equal(dayIn('America/Chicago', at('2026-11-28T06:30:00Z')), '2026-11-28');
  const late = clockIn('America/Chicago', at('2026-11-28T05:30:00Z'));
  assert.deepEqual([late.today, late.yesterday, late.hour, late.minute, late.slot], ['2026-11-27', '2026-11-26', 23, 30, '2026-11-27T23']);
  const early = clockIn('America/Los_Angeles', at('2026-11-28T08:30:00Z'));
  assert.deepEqual([early.today, early.hour, early.slot], ['2026-11-28', 0, '2026-11-28T00']);
});

test('a zone east of UTC is already on the next day', () => {
  assert.equal(dayIn('Asia/Tokyo', at('2026-11-27T16:00:00Z')), '2026-11-28');
  const b = dayBoundsUtc('Asia/Tokyo', '2026-11-28');
  assert.equal(new Date(b.start).toISOString(), '2026-11-27T15:00:00.000Z');
  assert.equal(b.end - b.start, 24 * H);
});

test('both clock change days: 23 and 25 hours, and every instant inside is that day', () => {
  for (const [day, hours] of [['2026-03-08', 23], ['2026-11-01', 25], ['2026-11-28', 24]]) {
    const b = dayBoundsUtc('America/Chicago', day);
    assert.equal((b.end - b.start) / H, hours, day);
    assert.equal(dayIn('America/Chicago', b.start), day);
    assert.equal(dayIn('America/Chicago', b.end - 1), day);
    assert.equal(dayIn('America/Chicago', b.end), day.slice(0, 8) + String(+day.slice(8) + 1).padStart(2, '0'));
  }
  const syd = dayBoundsUtc('Australia/Sydney', '2026-10-04');
  assert.equal((syd.end - syd.start) / H, 23);
});

test('a zone that skips midnight starts its day after the gap', () => {
  const b = dayBoundsUtc('America/Santiago', '2026-09-06');
  assert.equal(dayIn('America/Santiago', b.start), '2026-09-06');
  assert.equal(dayIn('America/Santiago', b.start - 1), '2026-09-05');
});

test('brandClock reads the brand zone, the team zone when it has none', () => {
  assert.equal(brandClock({ tz: 'America/Los_Angeles' }, at('2026-11-28T07:00:00Z')).today, '2026-11-27');
  assert.equal(brandClock({}, at('2026-11-28T07:00:00Z')).today, '2026-11-28');
  assert.equal(brandClock(null, at('2026-11-28T07:00:00Z')).tz, TEAM_TZ);
});

test('today so far is always partial and knows how much of the day has gone', () => {
  const s = soFar('America/Chicago', at('2026-11-28T18:00:00Z'));
  assert.deepEqual([s.from, s.to, s.partial, s.share_of_day], ['2026-11-28', '2026-11-28', true, 0.5]);
  assert.equal(s.through, '2026-11-28T18:00:00.000Z');
  assert.equal(soFar('America/Chicago', at('2026-11-28T06:00:00Z')).share_of_day, 0);
});

test('every window choice, worked out from the brand day', () => {
  const now = at('2026-11-28T15:00:00Z');   // Saturday Nov 28 in Central
  const w = c => { const x = windowOf('America/Chicago', c, now); return [x.choice, x.from, x.to, x.days, x.partial]; };
  assert.deepEqual(w('today'), ['today', '2026-11-28', '2026-11-28', 1, true]);
  assert.deepEqual(w('yesterday'), ['yesterday', '2026-11-27', '2026-11-27', 1, false]);
  assert.deepEqual(w('7d'), ['7d', '2026-11-21', '2026-11-27', 7, false]);
  assert.deepEqual(w('14d'), ['14d', '2026-11-14', '2026-11-27', 14, false]);
  assert.deepEqual(w('28d'), ['28d', '2026-10-31', '2026-11-27', 28, false]);
  assert.deepEqual(w('30d'), ['30d', '2026-10-29', '2026-11-27', 30, false]);
  assert.deepEqual(w('90d'), ['90d', '2026-08-30', '2026-11-27', 90, false]);
  assert.deepEqual(w('month'), ['month', '2026-11-01', '2026-11-27', 27, false]);
  assert.deepEqual(w('last-month'), ['last-month', '2026-10-01', '2026-10-31', 31, false]);
  assert.deepEqual(w('wtd'), ['wtd', '2026-11-23', '2026-11-27', 5, false]);
  assert.deepEqual(w({ from: '2026-11-20', to: '2026-11-28' }), ['custom', '2026-11-20', '2026-11-28', 9, true]);
  assert.deepEqual(w({ days: 7 }), ['7d', '2026-11-21', '2026-11-27', 7, false]);
  assert.deepEqual(w('nonsense'), w('month'));
  assert.ok(CHOICES.includes('custom'));
  assert.equal(windowOf('America/Chicago', '7d', now).label, 'Nov 21 to 27');
});

test('the 1st of a month: month to date is today alone, partial; a Monday week to date is today', () => {
  const first = windowOf('America/Chicago', 'month', at('2026-12-01T18:00:00Z'));
  assert.deepEqual([first.from, first.to, first.partial], ['2026-12-01', '2026-12-01', true]);
  const mon = windowOf('America/Chicago', 'wtd', at('2026-11-30T18:00:00Z'));
  assert.deepEqual([mon.from, mon.to, mon.partial], ['2026-11-30', '2026-11-30', true]);
  assert.deepEqual(windowOf('America/Chicago', 'last-month', at('2026-01-05T18:00:00Z')).from, '2025-12-01');
});

test('the old window rule and the new one give the same last N days', () => {
  const now = at('2026-11-28T15:00:00Z');
  for (const n of [7, 14, 30, 90]) {
    const a = windowFor('America/Chicago', { days: n }, now), b = windowOf('America/Chicago', { days: n }, now);
    assert.deepEqual([a.from, a.to, a.today], [b.from, b.to, b.today]);
  }
});

test('the change log window: days become the brand day as UTC instants', () => {
  const r = instantRange('America/Chicago', '2026-11-21', '2026-11-27');
  assert.deepEqual(r, { from: '2026-11-21T06:00:00', to: '2026-11-28T06:00:00' });
  assert.deepEqual(instantRange('America/Chicago', '2026-11-21', '2026-11-27T23:59:59'), r);
  const inside = '2026-11-28T03:00:00+0000', after = '2026-11-28T06:00:00+0000', edge = '2026-11-28T05:59:59.900Z';
  assert.ok(inside >= r.from && inside <= r.to, '9pm Central on the 27th is inside');
  assert.ok(edge <= r.to, 'the last second is inside');
  assert.ok(!(after <= r.to), 'midnight Central on the 28th is outside');
  assert.ok(!('2026-11-21T05:00:00Z' >= r.from), '11pm Central on the 20th is outside');
  assert.deepEqual(instantRange('UTC', '2026-11-21T10:00:00Z', 'x'), { from: '2026-11-21T10:00:00Z', to: 'x' });
});

test('a source on another clock is named', () => {
  assert.equal(clockNote('America/Chicago', 'America/Chicago'), '');
  assert.equal(clockNote('America/Chicago', null), '');
  assert.match(clockNote('America/Chicago', 'America/New_York', 'Meta'), /^Meta counts days in America\/New_York/);
  assert.equal(rangeLabel('2026-10-25', '2026-11-23'), 'Oct 25 to Nov 23');
  assert.equal(rangeLabel('2026-11-22', '2026-11-22'), 'Nov 22');
});

test('isDay: a real calendar day only', () => {
  for (const d of ['2026-02-28', '2028-02-29', '2026-11-30']) assert.equal(isDay(d), true, d);
  for (const d of ['2026-02-30', '2026-02-29', '2026-13-01', '2026-11-31', '2026-1-01', '', null]) assert.equal(isDay(d), false, String(d));
});
