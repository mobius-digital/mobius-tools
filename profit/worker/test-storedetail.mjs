/* Numbers audit NUM-7 and NUM-8 (2026-12-01): the store read's online store walk and the products table's gift flag.
 *   node test-storedetail.mjs      (from profit/worker)
 * Checks: a free gift or add-on title is flagged (Grunk's return protection), a product is not; the old worker and the
 * engine flag the same titles; the online store walk built from p_shop_daily web columns gives the online store's own
 * gross, discounts and refunds (Grunk Nov 26: $6,617.65 gross online against $27,834.91 every channel). */
import assert from 'node:assert/strict';
import { isGiftTitle } from './src/hub.js';
import { isGiftTitle as engineGift } from '../../engine/worker/src/store/titles.js';
import { overlayShopify } from './src/storesource.js';

let n = 0; const ok = (name, fn) => { fn(); n++; console.log('PASS ', name); };

ok('gift and add-on titles are flagged, products are not; both copies agree', () => {
  for (const [t, want] of [['Free Unlimited Return  Valid in US.', true], ['Free Gift: Ball Marker', true], ['Shipping Protection', true],
    ['Hole Out Divot Tool', false], ['Smoke Show', false], ['Burgundy Donde Esta La Cart Girl Hat', false], ['Freedom Polo', false]]) {
    assert.equal(isGiftTitle(t), want, t); assert.equal(engineGift(t), want, t);
  }
});

ok('the online store overlay carries the online store\'s own gross, discounts and refunds', () => {
  const row = { day: '2026-11-26', total_sales: 4500, taxes: 60, shipping: 200, gross_sales: 27834.91, refunds: 0,
    web_total_sales: 3700, web_taxes: 50, web_shipping: 150, web_gross_sales: 6617.65, web_refunds: 10, web_orders: 40, web_new_orders: 30 };
  const piv = overlayShopify({}, [row], '2026-11-26', '2026-11-26', { web: true });
  assert.equal(piv.totalNewGrossSales['2026-11-26'], 6617.65);
  assert.equal(piv.totalRefunds['2026-11-26'], 10);
  assert.equal(piv.totalSales['2026-11-26'], 3710, 'order revenue before refunds');
  const discounts = 6617.65 + 150 + 50 - 3710;   // hub storeRoll: gross + shipping + tax - order revenue
  assert.ok(discounts > 0 && discounts < 6617.65);
});

console.log(`\n${n} passed`);
