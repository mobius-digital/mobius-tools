// The required scopes are ONE list (src/shopifyapp.js REQUIRED_SCOPES); shopify.app.toml `scopes` must match it exactly,
// or the next `shopify app deploy` undoes a change made in the Dev Dashboard. Run: node test-scopes.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { REQUIRED_SCOPES, OPTIONAL_SCOPES, WRITE_SCOPES, PIXEL_SCOPES, holdsScope, missingScopes } from './src/shopifyapp.js';
const toml = readFileSync(new URL('../shopify.app.toml', import.meta.url), 'utf8');
const req = (toml.match(/^scopes\s*=\s*"([^"]*)"/m) || [])[1];
assert.ok(req, 'toml has a scopes line');
assert.deepEqual(req.split(','), REQUIRED_SCOPES, 'toml scopes = REQUIRED_SCOPES, same order');
const opt = (toml.match(/^optional_scopes\s*=\s*\[([^\]]*)\]/m) || [])[1];
assert.deepEqual(opt.split(',').map(s => s.trim().replace(/"/g, '')).filter(Boolean), OPTIONAL_SCOPES, 'optional_scopes match');
assert.ok(!REQUIRED_SCOPES.some(s => s.startsWith('write_')), 'no write scope is required');
const src = readFileSync(new URL('./src/worker.js', import.meta.url), 'utf8');
assert.match(src, /const SHOPIFY_SCOPES = REQUIRED_SCOPES\.join\(','\);/, 'worker.js builds SHOPIFY_SCOPES from the one list');
assert.match(src, /path === '\/shopify\/app\/api\/scopes'/, 'worker.js routes the scopes call to the app handler');
// write_x implies read_x: Shopify lists only the write scope when both are held
const all = REQUIRED_SCOPES.join(',');
assert.deepEqual(missingScopes(all), [], 'holding every scope = nothing missing');
const short = REQUIRED_SCOPES.filter(s => s !== 'read_products' && s !== 'read_discounts').concat(['write_products', 'write_discounts']).join(',');
assert.deepEqual(missingScopes(short), [], 'write_products / write_discounts stand in for their reads');
assert.ok(holdsScope(new Set(['write_products']), 'read_products'), 'a Set works too');
assert.ok(!holdsScope('read_products', 'write_products'), 'a read never implies the write');
const old = 'read_orders,read_customers,read_products,read_reports,read_inventory,read_returns';
assert.deepEqual(missingScopes(old), REQUIRED_SCOPES.slice(6), 'an old install lists every scope added after it');
// 2026-12-01: full read access. Every one of these is required, in the toml, and nothing on the do-not-add list is.
const ADDED = ['read_locations', 'read_fulfillments', 'read_assigned_fulfillment_orders', 'read_third_party_fulfillment_orders',
  'read_shipping', 'read_draft_orders', 'read_shopify_payments_payouts', 'read_shopify_payments_disputes', 'read_publications',
  'read_content', 'read_themes', 'read_all_orders'];
for (const s of ADDED) { assert.ok(REQUIRED_SCOPES.includes(s), s + ' required'); assert.ok(req.split(',').includes(s), s + ' in toml'); assert.match(toml, new RegExp('^#\\s+' + s + '\\s+\\S', 'm'), s + ' has a why line'); }
for (const s of ['write_pixels', 'read_customer_events', 'read_gift_cards']) assert.ok(!req.includes(s) && !REQUIRED_SCOPES.includes(s), s + ' not asked');
// 2026-12-01 (own tracking PR 2): the two pixel scopes are OPTIONAL, each with a why line, and never required.
for (const s of ['write_pixels', 'read_customer_events']) {
  assert.ok(OPTIONAL_SCOPES.includes(s), s + ' optional'); assert.ok(!REQUIRED_SCOPES.includes(s), s + ' not required');
  assert.match(toml, new RegExp('^#\\s+' + s + '\\s+\\S', 'm'), s + ' has a why line');
}
assert.deepEqual(OPTIONAL_SCOPES, [...WRITE_SCOPES, ...PIXEL_SCOPES], 'optional = product/discount writes + pixel');
assert.doesNotMatch(toml, /Do NOT add write_pixels/, 'the old do-not-add line is gone');
assert.match(toml, /^use_legacy_install_flow = false$/m, 'managed installation stays on');
assert.equal(new Set(REQUIRED_SCOPES).size, REQUIRED_SCOPES.length, 'no scope listed twice');
// a store that approved only the first eleven is told exactly the twelve new ones, and nothing throws
assert.deepEqual(missingScopes(REQUIRED_SCOPES.slice(0, 11).join(',')), ADDED, 'the twelve new scopes are what an existing store is missing');
// the order webhooks are subscribed in the toml, on the order route
assert.ok(toml.replace(/\r/g, '').includes('uri = "https://mobius-profit.mobius-digital.workers.dev/shopify/webhooks/orders"\n  topics = [ "orders/create", "orders/updated", "orders/cancelled", "refunds/create" ]'), 'order webhooks in the toml');
assert.equal(missingScopes(null).length, REQUIRED_SCOPES.length, 'no scopes stored = all missing, no throw');
console.log('ok  scopes: toml, REQUIRED_SCOPES and SHOPIFY_SCOPES agree; holdsScope and missingScopes');
