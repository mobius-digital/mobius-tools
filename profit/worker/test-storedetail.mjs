/* Numbers audit NUM-7 and NUM-8 (2026-12-01, with the review of the same day): the store read's online store walk and
 * the products table's gift mark.
 *   node test-storedetail.mjs      (from profit/worker)
 * Checks: a gift or add-on is marked by the id list or a near $0 price, never by its title (a real "Gift Set" is a
 * product), the same in the old worker and the engine; a window with today in it gets the online store walk when
 * today has Shopify's split so far; the online store overlay gives the online store's own gross and refunds. */
import assert from 'node:assert/strict';
import { isGift, webWindowOk, GIFT_PRICE_UNDER } from './src/hub.js';
import { isGift as engineGift, GIFT_PRICE_UNDER as ENGINE_UNDER } from '../../engine/worker/src/store/titles.js';
import { overlayShopify } from './src/storesource.js';

let n = 0; const ok = (name, fn) => { fn(); n++; console.log('PASS ', name); };
const addDays = (d, k) => { const t = new Date(d + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + k); return t.toISOString().slice(0, 10); };

ok('gifts and add-ons by the id list or a near $0 price; a real Gift Set is a product; both copies agree', () => {
  const gifts = new Set(['9721157943592']);
  for (const [id, price, want, why] of [
    ['9721157943592', 10.03, true, 'Bonk divot tool: on the list'],
    ['10566101139649', 3.3, true, 'Grunk return protection: $3.30'],
    ['1', 0, true, 'a $0 gift product'],
    ['2', 39.95, false, 'a "Gift Set" at $39.95 is a product'],
    ['3', null, false, 'no price read, not on the list'],
  ]) { assert.equal(isGift(id, price, gifts), want, why); assert.equal(engineGift(id, price, gifts), want, why); }
  assert.equal(GIFT_PRICE_UNDER, ENGINE_UNDER);
});

ok('a window with today in it: closed days need their split after the day ended, today needs a split so far', () => {
  const today = '2026-12-01', tz = 'America/Chicago';
  const closed = d => ({ day: d, web_total_sales: 100, web_at: '2026-12-01 18:00:00' });
  const rows = [closed('2026-11-29'), closed('2026-11-30'), { day: today, web_total_sales: 40, web_at: '2026-12-01 18:00:00' }];
  assert.equal(webWindowOk(rows, '2026-11-29', today, today, addDays, tz), true, 'This week, Today: the online store walk');
  assert.equal(webWindowOk(rows, today, today, today, addDays, tz), true, 'Today alone');
  assert.equal(webWindowOk(rows.slice(0, 2), '2026-11-29', today, today, addDays, tz), false, 'today not read yet');
  assert.equal(webWindowOk([closed('2026-11-30')], '2026-11-29', '2026-11-30', today, addDays, tz), false, 'a closed day missing');
});

ok('the online store overlay carries the online store\'s own gross, discounts and refunds', () => {
  const row = { day: '2026-11-26', total_sales: 4500, taxes: 60, shipping: 200, gross_sales: 27834.91, refunds: 0,
    web_total_sales: 3700, web_taxes: 50, web_shipping: 150, web_gross_sales: 6617.65, web_refunds: 10, web_orders: 40, web_new_orders: 30 };
  const piv = overlayShopify({}, [row], '2026-11-26', '2026-11-26', { web: true });
  assert.equal(piv.totalNewGrossSales['2026-11-26'], 6617.65);
  assert.equal(piv.totalRefunds['2026-11-26'], 10);
  assert.equal(piv.totalSales['2026-11-26'], 3710, 'order revenue before refunds');
});

console.log(`\n${n} passed`);
