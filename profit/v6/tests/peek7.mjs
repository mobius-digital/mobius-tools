// node tests/peek7.mjs (from profit/v6). The brand peek (kit/peek7.js, walk step 4): which days each window reads,
// the funnel steps from a Google Analytics read (visit counts first, no rate over 100%), the answer line, and that the
// file has no em or en dashes and no innerHTML.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
globalThis.window ??= globalThis; globalThis.location ??= { hash: '#/', pathname: '/', search: '' }; globalThis.history ??= { replaceState() {}, state: null };
const P = await import('../kit/peek7.js');

let n = 0; const ok = async (name, fn) => { await fn(); n++; console.log('PASS ', name); };
const DASH = new RegExp('[' + String.fromCharCode(0x2013, 0x2014) + ']');
const NOON_DEC18 = Date.parse('2026-12-18T18:00:00Z');   // Fri Dec 18, noon Central

await ok('yesterday reads Dec 17 against Dec 16', () => {
  const r = P.peekRange('yesterday', 'America/Chicago', NOON_DEC18);
  assert.deepEqual([r.from, r.to, r.pfrom, r.pto, r.days], ['2026-12-17', '2026-12-17', '2026-12-16', '2026-12-16', 1]);
});
await ok('today so far reads Dec 18 against Dec 17', () => {
  const r = P.peekRange('today', 'America/Chicago', NOON_DEC18);
  assert.deepEqual([r.from, r.to, r.pfrom], ['2026-12-18', '2026-12-18', '2026-12-17']);
});
await ok('last 7 days ends yesterday, the 7 before it are the compare', () => {
  const r = P.peekRange('7d', 'America/Chicago', NOON_DEC18);
  assert.deepEqual([r.from, r.to, r.pfrom, r.pto], ['2026-12-11', '2026-12-17', '2026-12-04', '2026-12-10']);
});
await ok('last week is the last full Monday to Sunday (Dec 7 to 13 on a Friday)', () => {
  const r = P.peekRange('week', 'America/Chicago', NOON_DEC18);
  assert.deepEqual([r.from, r.to, r.pfrom, r.pto], ['2026-12-07', '2026-12-13', '2026-11-30', '2026-12-06']);
});
await ok('last week on a Monday is the week that just ended, never the partial one', () => {
  const r = P.peekRange('week', 'America/Chicago', Date.parse('2026-12-14T18:00:00Z'));
  assert.deepEqual([r.from, r.to], ['2026-12-07', '2026-12-13']);
});
await ok('funnel uses visit counts (Party Patch Dec 17: 182 / 6 / 7 / 1), flags a step over the one before', () => {
  const f = P.funnelSteps({ sessions: 182, addToCarts: 14, atcSessions: 6, checkoutSessions: 7, checkouts: 7, ecommercePurchases: 1 },
    { sessions: 187, atcSessions: 12, checkoutSessions: 18, ecommercePurchases: 4 });
  assert.deepEqual(f.steps.map(s => s.value), [182, 6, 7, 1]);
  assert.deepEqual(f.steps.map(s => s.before), [187, 12, 18, 4]);
  assert.equal(f.over, true);
  assert.equal(f.conv.toFixed(4), (1 / 182).toFixed(4));
  assert.equal(f.pconv.toFixed(4), (4 / 187).toFixed(4));
});
await ok('funnel falls back to events when visit counts are missing, and is null with no sessions', () => {
  const f = P.funnelSteps({ sessions: 100, addToCarts: 9, checkouts: 4, ecommercePurchases: 2 }, null);
  assert.deepEqual(f.steps.map(s => s.value), [100, 9, 4, 2]);
  assert.equal(f.over, false);
  assert.equal(P.funnelSteps({}, null), null);
});
await ok('answer line says the online store and the outside sales apart', () => {
  const t = P.answerLine({ orders: 1, sessions: 182, prevOrders: 4, web: 9.95, all: 2323.95, spend: 62.4 });
  assert.match(t, /^1 order from 182 visits, against 4 before\./);
  assert.match(t, /outside the online store/);
  assert.match(t, /\$9\.95 on \$62\.40/);
});
await ok('no dashes and no innerHTML in the peek', () => {
  const src = readFileSync(new URL('../kit/peek7.js', import.meta.url), 'utf8');
  assert.ok(!DASH.test(src));
  assert.ok(!/innerHTML/.test(src));
});
await ok('where visits stopped: the step whose rate fell most, said in one sentence', () => {
  const f = P.funnelSteps({ sessions: 1840, atcSessions: 161, checkoutSessions: 88, ecommercePurchases: 41 }, { sessions: 1712, atcSessions: 150, checkoutSessions: 92, ecommercePurchases: 44 });
  assert.equal(f.steps[f.stop].label, 'Checkouts'); assert.equal(f.fell, true);
  assert.equal(P.stopLine(f, 'Dec 16'), 'Most were lost at checkout: 54.7% of carts reached checkout, against 61.3% on Dec 16.');
  const g = P.funnelSteps({ sessions: 100, atcSessions: 10, ecommercePurchases: 5 }, null);
  assert.equal(g.fell, false); assert.match(P.stopLine(g, 'x'), /^The biggest drop is at the cart: 10\.0% of visits added to cart\.$/);
});
console.log(`\n${n} passed`);
process.exit(0);   // the kit holds timers open (toasts, tips): exit once every check passed
