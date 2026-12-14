/* Brand settings > Buying calls: the keys the rules route keeps (brand.js buyingKeysOf) and what rulesFor hands back. */
import assert from 'node:assert/strict';
import { buyingKeysOf, rulesFor } from './src/brand.js';

assert.deepEqual(buyingKeysOf({}), {}, 'nothing sent, nothing saved');
assert.deepEqual(buyingKeysOf({ mer_floor: '2.5', min_step: '', creator_pool_floor: 50, creator_set_floor: -3 }), { mer_floor: 2.5, min_step: 0, creator_pool_floor: 50 }, 'numbers cleaned, a negative dropped, blank = standard');
assert.equal(buyingKeysOf({ no_cuts: 'Fix the ads — not a cut' }).no_cuts, 'Fix the ads, not a cut', 'no em dashes saved');
assert.equal(buyingKeysOf({ creator_offs: 'suggest' }).creator_offs, 'suggest');
assert.equal(buyingKeysOf({ creator_offs: 'yes please' }).creator_offs, 'auto');
assert.deepEqual(buyingKeysOf({ drop_campaigns: [{ id: '120251274010350115', from: '2026-12-08', name: 'Mystery Box' }, { id: 'abc' }, 'x', { id: '9', from: 'soon' }] }).drop_campaigns,
  [{ id: '120251274010350115', from: '2026-12-08', name: 'Mystery Box' }, { id: '9', from: null, name: null }], 'ids digits only, bad dates dropped');
const r = rulesFor({ target_cpa: 47, target_roas: 2.5 }, { mer_floor: 2.5, no_cuts: 'x', mer_channels: ['amazon'] });
assert.equal(r.mer_floor, 2.5); assert.equal(r.no_cuts, 'x'); assert.equal('min_step' in r, false, 'an unsaved key stays absent');
console.log('ok  buying keys: 9 checks');
