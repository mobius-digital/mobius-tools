// node tests/funnel-rates.mjs (from profit/v6). Store > Funnel step rates (walk step 5, 2026-12-18): Google Analytics
// counts each step on its own, so a later step can top the one before (Party Patch Dec 17: 6 carts, 7 checkouts). No
// rate over 100%, no negative "go no further", the plain note once, and the biggest leak only on enough people.
import assert from 'node:assert/strict';
import { ok, done } from './_fixtures.mjs';
import * as FN from '../pages/store/funnel.js';
import * as M from '../pages/checkin/model.js';

/* Party Patch, Dec 17 2026 (GA4): 182 sessions, 6 visits with an add to cart, 7 with a checkout, 1 order */
const PP = [
  { id: 'sessions', label: 'Sessions', value: 182, rate: 1 },
  { id: 'carts', label: 'Add to cart', value: 6, rate: 6 / 182 },
  { id: 'checkouts', label: 'Checkout', value: 7, rate: 7 / 182 },
  { id: 'orders', label: 'Orders', value: 1, rate: 1 / 182 },
];

await ok('stepRate: a later step over the one before has no rate, only "over"', () => {
  assert.deepEqual(FN.stepRate(6, 7), { rate: null, over: true });
  assert.deepEqual(FN.stepRate(7, 1), { rate: 1 / 7, over: false });
  assert.deepEqual(FN.stepRate(0, 3), { rate: null, over: false });
  assert.deepEqual(FN.stepRate(null, 3), { rate: null, over: false });
  assert.equal(FN.overText(6, 7), '7 of 6');
});

await ok('biggestDrop and the sentence skip a step that tops the one before', () => {
  const d = FN.biggestDrop(PP);
  assert.ok(d, 'there is a drop');
  assert.ok(d.rate <= 1 && d.rate >= 0, 'never a rate over 100%');
  assert.notEqual(d.i, 2, 'add to cart to checkout (7 of 6) is never the biggest drop');
  const s = FN.funnelSentence(PP);
  assert.doesNotMatch(s, /-\d+%/, 'no negative percent');
  assert.doesNotMatch(s, /1\d\d\.\d%|1\d\d%/, 'no rate over 100%');
  assert.ok(FN.anyOver(PP), 'the card knows a step topped the one before');
  assert.equal(FN.anyOver([PP[0], PP[1]]), false);
});

await ok('segRates: counts, never a percent over 100, for a step that tops the one before', () => {
  const R = FN.segRates({ sessions: 21, carts: 1, checkouts: 2, orders: 1 });
  assert.equal(R.checkout.rate, null);
  assert.equal(R.checkout.text, '2 of 1');
  assert.ok(R.order.rate === 0.5 && R.order.text == null);
  assert.ok(R.cart.rate > 0 && R.cart.rate < 1);
  assert.equal(FN.OVER_NOTE, 'Google Analytics counts each step on its own, so a later step can top the one before.');
});

const SITE = { sessions: 5000, carts: 400, checkouts: 200, orders: 100 };
const dev = (id, sessions, carts, checkouts, orders) => ({ id, name: id, sessions, carts, checkouts, orders });

await ok('biggestLeak: under 100 sessions in the segment = no leak (Party Patch read 2 orders off 21 sessions)', () => {
  /* a landing page with 90 sessions (3% of the site, so only the new 100 floor keeps it out) that loses every cart */
  const site = { sessions: 3000, carts: 300, checkouts: 150, orders: 90 };
  const page = { id: '/p', name: '/p', sessions: 90, carts: 30, checkouts: 0, orders: 0 };
  assert.equal(FN.biggestLeak(site, { devices: [], pages: [page] }), null);
  assert.ok(FN.biggestLeak(site, { devices: [], pages: [{ ...page, sessions: 150 }] }), 'the same page on 150 sessions is a leak');
});

await ok('biggestLeak: under 3 orders estimated = no leak', () => {
  /* a small gap: mobile 30% of carts reach checkout vs 50% on desktop, 20 carts, about 1 order */
  const segs = { devices: [dev('mobile', 300, 20, 6, 3), dev('desktop', 4700, 380, 190, 97)], pages: [] };
  const L = FN.biggestLeak(SITE, segs);
  assert.ok(L == null || L.orders >= FN.LEAK_MIN_ORDERS, 'a leak, when there is one, is worth 3+ orders');
  assert.equal(FN.LEAK_MIN_SESSIONS, 100);
});

await ok('biggestLeak: a step pair over 100% is never the leak, a real one still is', () => {
  /* mobile: more checkouts than carts (GA counted them on their own) and a real drop from sessions to carts */
  const segs = { devices: [dev('mobile', 3000, 90, 120, 30), dev('desktop', 2000, 310, 80, 70)], pages: [] };
  const L = FN.biggestLeak(SITE, segs);
  assert.ok(L, 'the real leak is found');
  assert.ok(L.rate <= 1 && L.rest <= 1, 'both rates are real rates');
  assert.ok(!(L.seg.id === 'mobile' && L.from === 'carts' && L.to === 'checkouts'), 'the over pair is skipped');
  assert.ok(L.orders >= 3);
});

await ok('check-in: Sessions and Add to carts rows read now vs normal by now, "Not read" when missing', () => {
  const now = { today_so_far: { revenue: 100, orders: 2, spend: 50, mer: 2 }, normal_by_now: { revenue: 120, orders: 3, spend: 60, mer: 2 }, vs: { revenue: 0.83 },
    site: { sessions: { now: 182, normal_by_now: 240.4, vs: 0.76 }, add_to_carts: { now: null, normal_by_now: 12 }, atc_basis: 'visits', note: '' } };
  const t = M.nowTiles(now);
  assert.deepEqual(t.map(x => x.label), ['Revenue', 'Orders', 'Ad spend', 'MER', 'Sessions', 'Add to carts']);
  const s = t.find(x => x.key === 'sessions'), a = t.find(x => x.key === 'add_to_carts');
  assert.equal(s.now, '182'); assert.equal(s.normal, '240'); assert.equal(s.vs, 0.76);
  assert.equal(a.now, 'Not read'); assert.equal(a.normal, '12'); assert.equal(a.vs, null);
  assert.equal(M.nowTiles({ ...now, site: null }).length, 4, 'no site read, no extra rows');
  assert.match(M.siteLine(now.site), /Google Analytics/);
  assert.equal(M.siteLine({ sessions: {}, note: 'Google Analytics is not connected for this brand, so sessions and add to carts are not read.' }),
    'Google Analytics is not connected for this brand, so sessions and add to carts are not read.');
});

done('funnel-rates');
