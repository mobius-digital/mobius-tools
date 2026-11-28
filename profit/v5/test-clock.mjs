// node test-clock.mjs (from profit/v5). No DOM, no network.
// The page head's dates come from the one clock (clock.js, a copy of engine/worker/src/platform/time.js) in the brand's
// zone, never from the laptop's clock; and clock.js is that copy.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.location ??= { search: '', hostname: 'localhost', hash: '', href: 'http://localhost/', origin: 'http://localhost', pathname: '/' };
const { rangeOf } = await import('./data.js');
const clock = await import('./clock.js');

let n = 0;
const ok = (name, fn) => { fn(); n++; console.log('ok  ' + name); };

// 11:30pm Pacific on Friday Nov 27 = 1:30am Central on Saturday Nov 28.
const now = new Date('2026-11-28T07:30:00Z');

ok('a Pacific brand is still on Nov 27, the team on Nov 28, whatever the laptop says', () => {
  const pac = rangeOf({ preset: 'today' }, now, 'America/Los_Angeles'), team = rangeOf({ preset: 'today' }, now);
  assert.equal(pac.from, '2026-11-27');
  assert.equal(team.from, '2026-11-28');
  assert.equal(team.tz, 'America/Chicago');
  assert.equal(pac.partial, true);
});
ok('last 7 days ends on the brand\'s yesterday', () => {
  const r = rangeOf({ preset: '7d' }, now, 'America/Los_Angeles');
  assert.deepEqual([r.from, r.to, r.days, r.partial], ['2026-11-20', '2026-11-26', 7, false]);
});
ok('this month on the 1st is the 1st alone', () => {
  const r = rangeOf(null, new Date('2026-12-01T18:00:00Z'));
  assert.deepEqual([r.preset, r.from, r.to], ['month', '2026-12-01', '2026-12-01']);
});
ok('a saved custom range keeps its dates', () => {
  const r = rangeOf({ preset: 'custom', from: '2026-11-02', to: '2026-11-09' }, now, 'Asia/Tokyo');
  assert.deepEqual([r.from, r.to, r.days, r.label], ['2026-11-02', '2026-11-09', 8, 'Nov 2 to 9']);
});
ok('clock.js is the engine clock, copied', () => {
  const src = readFileSync(new URL('../../engine/worker/src/platform/time.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  const copy = readFileSync(new URL('./clock.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  assert.ok(copy.endsWith(src));
  assert.equal(clock.TEAM_TZ, 'America/Chicago');
});

console.log(`\n${n} checks passed`);
/* data.js keeps a timer for the live app; the checks are done */
process.exit(0);
