/* Brand settings, sample world only: fixed costs, Shopify connections, the store source and the brands' goals objects
   (the routes with no fixture in pages/_sample/), kept in this tab. Every name is invented; nothing is real.
   sampleWrite (write.js setWriter) changes this world and sends nothing. On the first change it puts a reader in
   front of the sample fixtures (data.js setReader) that answers /api/brands, /api/accounts and /api/brand/rules from
   the changed world, and leaves it on after the page closes, so Home and Ads show the new goal in the same tab. */

import { setReader, sampleAnswer, fixture, ApiError } from '../../data.js';
import { RULE_NUMBERS } from './model.js';
import { OWN_ATTR_MODE } from '../../config.js';

const copy = v => JSON.parse(JSON.stringify(v));
const NL = 'brand_northlake_golf';

/* the goals object each brand row holds (goals_json); hands_off left out = never saved, the server default applies */
const GOALS = {
  [NL]: { season: { label: 'Holiday', mode: 'auto' }, note: 'Planned with the client in November' },
  brand_copper_kettle_pets: { hands_off: false },
};
const EXPENSES = {
  [NL]: [
    { id: 11, name: 'Warehouse rent', category: 'rent', category_label: 'Rent and premises', kind: 'monthly', amount: 2400, start_date: '2026-01-01', end_date: null, is_ad_spend: 0, notes: null },
    { id: 12, name: 'Email platform', category: 'software', category_label: 'Software', kind: 'monthly', amount: 350, start_date: '2026-03-01', end_date: null, is_ad_spend: 0, notes: null },
    { id: 13, name: 'Creator fees', category: 'marketing', category_label: 'Marketing, other', kind: 'pct_revenue', amount: 2, start_date: '2026-09-01', end_date: null, is_ad_spend: 1, notes: 'Paid to creators each month' },
  ],
};
const SOURCES = {
  [NL]: { from: '2026-11-01', to: '2026-11-30', sales: 182000, orders: 2410, cogs: 61000, ship_cost: 14800, ship_rev: 6100, handling: 3600, fees: 5400, margin_pct: null, verdict: 'ok' },
  brand_copper_kettle_pets: { from: '2026-11-01', to: '2026-11-30', sales: 64000, orders: 1180, cogs: null, ship_cost: 5200, ship_rev: 0, handling: null, fees: 1900, margin_pct: 0.45, verdict: 'missing' },
};
const CONNECTIONS = [
  { act_id: NL, name: 'Northlake Golf', active: true, shop: 'northlake-golf.example.com', status: 'connected', reconnect: false, missing_scopes: ['read_analytics'], last_sync_at: '2026-12-01T11:40:00Z', orders_sync_at: '2026-12-01T11:40:00Z', orders_days: 58, orders_error: null, install_url: 'https://example.com/shopify-app' },
  { act_id: 'brand_harbor_and_pine', name: 'Harbor & Pine', active: true, shop: 'harbor-and-pine.example.com', status: 'connected', reconnect: false, missing_scopes: [], last_sync_at: '2026-12-01T11:38:00Z', orders_sync_at: '2026-12-01T11:38:00Z', orders_days: 60, orders_error: null, install_url: 'https://example.com/shopify-app' },
  { act_id: 'brand_tallgrass_apparel', name: 'Tallgrass Apparel', active: true, shop: 'tallgrass-apparel.example.com', status: 'uninstalled', reconnect: false, missing_scopes: [], last_sync_at: null, orders_sync_at: null, orders_days: 0, orders_error: null, install_url: 'https://example.com/shopify-app' },
  { act_id: 'brand_copper_kettle_pets', name: 'Copper Kettle Pets', active: true, shop: null, status: 'not_connected', reconnect: false, missing_scopes: [], last_sync_at: null, orders_sync_at: null, orders_days: 0, orders_error: null, install_url: 'https://example.com/shopify-app' },
  { act_id: 'brand_brightside_patch', name: 'Brightside Patch', active: true, shop: 'brightside-patch.example.com', status: 'uninstalled', reconnect: true, missing_scopes: [], last_sync_at: null, orders_sync_at: null, orders_days: 0, orders_error: 'The store token ran out', install_url: 'https://example.com/shopify-app' },
];
const STORE = { [NL]: 'auto', brand_harbor_and_pine: 'shopify' };
const MODES = ['auto', 'tw', 'shopify'];
const LABEL = { auto: 'Shopify, online store and every channel', tw: 'Triple Whale', shopify: 'Shopify' };
const ATTR = ['tw', OWN_ATTR_MODE];

/* Brand settings > Categories: Northlake's store (collections and products, invented) and the set it starts with */
const SHOP = {
  [NL]: {
    collections: [{ id: '4101', title: 'Wedges', handle: 'wedges', count: 3 }, { id: '4102', title: 'Gloves', handle: 'gloves', count: 1 }, { id: '4103', title: 'Towels', handle: 'towels', count: 1 },
      { id: '4104', title: 'Head covers', handle: 'head-covers', count: 1 }, { id: '4105', title: 'Best sellers', handle: 'best-sellers', count: 4 }, { id: '4106', title: 'Holiday gifts', handle: 'holiday-gifts', count: 5 }],
    products: [{ id: 'p_nl_w56', title: 'Tour Wedge 56', type: 'Wedge' }, { id: 'p_nl_w60', title: 'Tour Wedge 60', type: 'Wedge' }, { id: 'p_nl_w52', title: 'Classic Wedge 52', type: 'Wedge' },
      { id: 'p_nl_glove', title: 'Range Glove', type: 'Glove' }, { id: 'p_nl_towel', title: 'Cart Towel', type: 'Towel' }, { id: 'p_nl_mark', title: 'Ball Marker Set', type: 'Accessory' },
      { id: 'p_nl_cover', title: 'Club Cover', type: 'Head cover' }],
    members: { 4101: ['p_nl_w56', 'p_nl_w60', 'p_nl_w52'], 4102: ['p_nl_glove'], 4103: ['p_nl_towel'], 4104: ['p_nl_cover'], 4105: ['p_nl_w56', 'p_nl_w60', 'p_nl_glove', 'p_nl_towel'], 4106: ['p_nl_w56', 'p_nl_glove', 'p_nl_towel', 'p_nl_mark', 'p_nl_cover'] },
  },
};
/* the worker's resolve (account-health categories.js resolveSet): custom first, then collections in the order sent */
function resolveSample(act, body) {
  const shop = SHOP[act] || { collections: [], members: {} };
  const taken = new Set(body.custom.map(c => c.name.toLowerCase()));
  const categories = body.custom.map(c => ({ name: c.name, from: 'custom', products: c.products.slice() }));
  const collections = [], missing = [];
  for (const id of body.collections) {
    const c = shop.collections.find(x => x.id === String(id));
    if (!c) { missing.push(String(id)); continue; }
    collections.push({ id: c.id, title: c.title, handle: c.handle });
    let name = c.title; if (taken.has(name.toLowerCase())) name += ' (collection)'; taken.add(name.toLowerCase());
    categories.push({ name, from: 'collection', id: c.id, products: (shop.members[c.id] || []).slice() });
  }
  return { v: 1, collections, custom: body.custom.map(c => ({ name: c.name, products: c.products.slice() })), categories, missing, resolved_at: '2026-12-01T15:20:00Z', by: 'sample' };
}
const CATS0 = { [NL]: resolveSample(NL, { collections: ['4101', '4102', '4103', '4104'], custom: [{ name: 'Accessories', products: ['p_nl_mark'] }] }) };
const catSummary = set => { const c = (set && set.categories) || []; return { on: c.length > 0, count: c.length, collections: c.filter(x => x.from === 'collection').length, custom: c.filter(x => x.from === 'custom').length, products: new Set(c.flatMap(x => x.products)).size, missing: (set && set.missing) || [] }; };

/* when each connected source last read, beside the plain connection list other pages read (connections stays a list
   of ids): every source a few minutes apart on the morning of Dec 1 */
const lastReads = b => Object.fromEntries((Array.isArray(b.connections) ? b.connections : []).filter(k => typeof k === 'string' && k !== 'shopify')
  .map((k, i) => [k, '2026-12-01T11:' + String(30 + i * 2).padStart(2, '0') + ':00Z']));

/* ---------- the world, in this tab ---------- */
let W = null;
async function world() {
  if (W) return W;
  const b = await fixture('brands');
  W = {
    brands: copy(b.brands || []).map(x => ({ ...x, goals_json: JSON.stringify(GOALS[x.id] || {}), last_reads: lastReads(x) })),
    rules: new Map(), expenses: copy(EXPENSES), nextId: 100, store: { ...STORE }, attr: {}, overlay: false, cats: copy(CATS0),
  };
  return W;
}
/** Tests: start the world again. */
export function resetSample() { W = null; }
const goalsOf = b => { try { return JSON.parse(b.goals_json || '{}') || {}; } catch { return {}; } };

/** The sample answer for a route with no fixture (and the changed world for brands, accounts and rules). null = not ours. */
export async function sampleGet(path) {
  const [p, qs] = String(path).split('?');
  const q = new URLSearchParams(qs || '');
  const act = q.get('act') || '';
  const w = await world();
  if (p === '/api/brands') return { brands: copy(w.brands) };
  if (p === '/api/accounts') return { accounts: w.brands.map(b => ({ act_id: b.id, name: b.name, active: b.status === 'active' ? 1 : 0, target_roas: b.target_roas ?? null, target_cpa: b.target_cpa ?? null, goals: goalsOf(b) })) };
  if (p === '/api/brand/rules') {
    if (!w.rules.has(act)) return null;
    return { ok: true, act_id: act, rules: copy(w.rules.get(act)) };
  }
  if (p === '/api/expenses') return { act, items: copy(w.expenses[act] || []), sources: SOURCES[act] ? { ...SOURCES[act] } : { cogs: null, ship_cost: null, handling: null, fees: null } };
  if (p === '/api/connections') return { clients: copy(CONNECTIONS), unmatched: [], app_configured: true };
  if (p === '/api/store-source') { const mode = w.store[act] || 'auto'; return { act, mode, modes: MODES.slice(), store_source: mode === 'tw' ? 'triple_whale' : 'shopify', store_label: LABEL[mode], days: [] }; }
  if (p === '/api/attr-source') return { act, mode: w.attr[act] || 'tw', modes: ATTR.slice(), lc_from: null, gate: false,
    coverage_14d: { from: null, to: null, orders: 0, touched: 0, paid: 0, share: null } };
  if (p === '/api/product-categories') {
    const set = w.cats[act] ? copy(w.cats[act]) : null;
    const shop = SHOP[act];
    return { act, set, summary: catSummary(set), ...(q.get('store') === '1' ? (shop ? { store: { source: 'admin', collections: copy(shop.collections), products: copy(shop.products) } } : { store_error: 'This brand has no Shopify store connected, so its collections cannot be read.' }) : {}) };
  }
  return null;
}
const OWN = new Set(['/api/product-categories', '/api/accounts', '/api/expenses', '/api/connections', '/api/store-source', '/api/attr-source']);
/** True when the sample answer for this path lives here (no fixture in pages/_sample/). */
export const sampleOwns = path => OWN.has(String(path).split('?')[0]);

/* the reader in front of the fixtures, once anything changed */
async function overlay(path, { worker } = {}) {
  const p = String(path).split('?')[0];
  if (p === '/api/brands' || OWN.has(p) || p === '/api/brand/rules') {
    const j = await sampleGet(path);
    if (j) return j;
  }
  return sampleAnswer(path, worker);
}
function cover(w) { if (!w.overlay) { w.overlay = true; setReader(overlay, { sample: true }); } }

const bad = (msg, status = 400) => new ApiError(msg, status, { error: msg });
/** The sample writer: the page's four writes change the world kept in this tab. Nothing is sent anywhere. */
export async function sampleWrite(name, body = {}) {
  const w = await world();
  if (name === 'brand.save') {
    const b = w.brands.find(x => x.id === (body.id || body.act));   // the path brand: write.js takes id, else act
    if (!b) throw bad('unknown account', 404);
    for (const k of ['target_roas', 'target_cpa']) if (k in body) b[k] = body[k] === '' ? null : +body[k];
    if (body.goals && typeof body.goals === 'object') b.goals_json = JSON.stringify(body.goals);
    cover(w);
    return { ok: true, sample: true };
  }
  if (name === 'rules.save') {
    if (!w.brands.some(x => x.id === body.act)) throw bad('unknown account', 404);
    if (!w.rules.has(body.act)) {
      const r = await sampleAnswer('/api/brand/rules?act=' + encodeURIComponent(body.act), 'profit').catch(() => null);
      w.rules.set(body.act, copy((r && r.rules) || {}));
    }
    const cur = w.rules.get(body.act), R = body.rules || {};
    for (const k of RULE_NUMBERS) if (k in R) { const v = +R[k]; if (isFinite(v) && v >= 0) cur[k] = v; }
    if (['cpa', 'ncpa', 'roas', 'cpl'].includes(R.goal_metric)) cur.goal_metric = R.goal_metric;
    if ('daily_channels' in R) cur.daily_channels = ['amazon', 'tiktok_shop', 'whatnot', 'pos', 'draft'].filter(x => Array.isArray(R.daily_channels) && R.daily_channels.includes(x));
    for (const k of ['mer_floor', 'min_step', 'creator_pool_floor', 'creator_set_floor']) if (k in R) { const v = +R[k]; if (isFinite(v) && v >= 0) cur[k] = v; }
    if ('no_cuts' in R) cur.no_cuts = String(R.no_cuts || '').slice(0, 300);
    if ('creator_offs' in R) cur.creator_offs = R.creator_offs === 'suggest' ? 'suggest' : 'auto';
    if ('drop_campaigns' in R) cur.drop_campaigns = (Array.isArray(R.drop_campaigns) ? R.drop_campaigns : []).filter(x => x && x.id).slice(0, 20);
    if ('mer_channels' in R) cur.mer_channels = ['amazon', 'tiktok_shop'].filter(x => Array.isArray(R.mer_channels) && R.mer_channels.includes(x));
    cover(w);
    return { ok: true, rules: copy(cur), sample: true };
  }
  if (name === 'expenses.save') {
    if (!Array.isArray(body.items) || body.items.length > 60) throw bad('items must be a list of at most 60');
    for (const x of body.items) if (!String(x.name || '').trim()) throw bad('Every expense needs a name.');
    w.expenses[body.act] = body.items.map(x => ({ ...x, id: x.id || ++w.nextId, category_label: x.category, is_ad_spend: x.is_ad_spend ? 1 : 0, is_marketing_cost: x.is_marketing_cost && !x.is_ad_spend ? 1 : 0 }));
    cover(w);
    return { ok: true, count: body.items.length, items: copy(w.expenses[body.act]), sample: true };
  }
  if (name === 'store.source') {
    if (!MODES.includes(body.mode)) throw bad('mode must be one of ' + MODES.join(', '));
    w.store[body.act] = body.mode;
    cover(w);
    return { ok: true, act: body.act, mode: body.mode, sample: true };
  }
  if (name === 'attr.save') {
    if (!ATTR.includes(body.mode)) throw bad('mode must be one of ' + ATTR.join(', '));
    if (body.mode === OWN_ATTR_MODE && body.force !== true) throw bad('Our own tracking has not passed its checks for this brand yet. Send force: true to switch anyway.', 409);
    w.attr[body.act] = body.mode;
    cover(w);
    return { ok: true, act: body.act, mode: body.mode, sample: true };
  }
  if (name === 'categories.save') {
    const custom = (body.custom || []).map(c => ({ name: String(c.name || '').trim(), products: (c.products || []).map(String) }));
    for (const c of custom) { if (!c.name) throw bad('Every custom category needs a name.'); if (!c.products.length) throw bad('"' + c.name + '" has no products. Pick at least one, or take the category out.'); }
    const collections = (body.collections || []).map(String);
    if (!collections.length && !custom.length) { delete w.cats[body.act]; return { ok: true, act: body.act, set: null, summary: catSummary(null), sample: true }; }
    if (collections.length && !SHOP[body.act]) throw bad('The store did not answer, so nothing was saved: this brand has no Shopify store connected.', 502);
    w.cats[body.act] = resolveSample(body.act, { collections, custom });
    return { ok: true, act: body.act, set: copy(w.cats[body.act]), summary: catSummary(w.cats[body.act]), sample: true };
  }
  return { ok: true, sample: true };
}
