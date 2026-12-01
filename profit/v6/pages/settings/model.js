/* Brand settings: the pure parts (no DOM, no network), so node tests run them.
     goalSheet(brand, rules)        the one goal sheet's values: the brand's two goals (ah /api/brands) and the rules
                                    doc's goals and ad rules (pw /api/brand/rules)
     goalWrites(id, before, after)  the named writes a goal save sends: one brand.save per changed brand goal
                                    ({ id, target_roas } or { id, target_cpa }), one rules.save with only the changed keys
     goalChanges(before, after)     the before and after lines the confirm shows
     handsOffState / handsOffBody   the hands off flag in the brand's goals object, and the save body that keeps every
                                    other key of it
     itemBody / nextExpenses        a fixed cost line as PUT /api/expenses takes it; the whole list with one change,
                                    refused over 60 lines
     connectionRows(brand, shop)    one row per source: /api/brands connections, Shopify from /api/connections
     perms(session)                 who may save what: the owner all, the team goals and costs, a client nothing
     costSources(sources)           "Where each cost comes from", from GET /api/expenses sources */

import { numText } from '../../kit/number.js';

export const SECTIONS = Object.freeze([
  { id: 'goals', label: 'Goals and ad rules' },
  { id: 'costs', label: 'Costs' },
  { id: 'connections', label: 'Connections' },
  { id: 'store', label: 'Store source' },
  { id: 'handsoff', label: 'Hands off' },
]);
export const sectionOf = id => (SECTIONS.some(s => s.id === id) ? id : 'goals');

/* the goal measure: what the brand is judged on (rules doc goal_metric) */
export const GOAL_METRICS = Object.freeze([
  { id: 'cpa', label: 'Cost per sale' },
  { id: 'ncpa', label: 'Cost per new customer' },
  { id: 'roas', label: 'ROAS' },
  { id: 'cpl', label: 'Cost per lead' },
]);
/* saved on the brand row (ah PUT /api/accounts/:id) */
export const BRAND_KEYS = Object.freeze(['target_roas', 'target_cpa']);
/* saved in the rules doc (pw PUT /api/brand/rules); every number key is one the worker keeps (TEST_KEYS) */
export const RULE_NUMBERS = Object.freeze(['goal_ncpa', 'goal_cpl', 'goal_meta', 'goal_google', 'goal_tiktok',
  'cr_judge_x', 'cr_min_days', 'cr_scale_buys', 'cr_cut_zero_x', 'cr_cut_spend_x', 'cr_cut_cpa_x', 'judge_days', 'judge_spend']);
export const RULE_KEYS = Object.freeze(['goal_metric', ...RULE_NUMBERS]);

/* how each value prints, and its plain name */
const KIND = { target_roas: 'ratio', goal_meta: 'ratio', goal_google: 'ratio', goal_tiktok: 'ratio', cr_judge_x: 'x', cr_cut_zero_x: 'x', cr_cut_spend_x: 'x', cr_cut_cpa_x: 'x',
  target_cpa: 'money', goal_ncpa: 'money', goal_cpl: 'cents', judge_spend: 'money', cr_min_days: 'days', judge_days: 'days', cr_scale_buys: 'count' };
export const NAMES = Object.freeze({
  goal_metric: 'Goal measure', target_roas: 'Goal ROAS', target_cpa: 'Goal cost per sale', goal_ncpa: 'Goal cost per new customer', goal_cpl: 'Goal cost per lead',
  goal_meta: 'Meta goal', goal_google: 'Google goal', goal_tiktok: 'TikTok goal',
  cr_judge_x: 'Wait, times the goal', cr_min_days: 'Wait, days', cr_scale_buys: 'Scale at results', cr_cut_zero_x: 'Cut with no result, times the goal',
  cr_cut_spend_x: 'Cut when spent, times the goal', cr_cut_cpa_x: 'Cut when over the goal cost by', judge_days: 'Judge a test after days', judge_spend: 'Judge a test after spend',
});

const isNum = v => v !== null && v !== undefined && v !== '' && isFinite(+v);
/** A value the sheet treats as set: a number over 0 (0 or blank is "Not set", the worker's own default). */
export const isSet = v => isNum(v) && +v > 0;

/** 'Not set', '2.50x', '$35', '$0.75', '3 days', '1.5x'. */
export function valueText(key, v) {
  if (key === 'goal_metric') return (GOAL_METRICS.find(m => m.id === v) || { label: 'Cost per sale' }).label;
  if (!isSet(v)) return 'Not set';
  const k = KIND[key] || 'count', n = +v;
  if (k === 'ratio') return numText(n, 'ratio');
  if (k === 'x') return String(Math.round(n * 100) / 100) + 'x';
  if (k === 'money') return '$' + (n % 1 ? n.toFixed(2) : n.toLocaleString('en-US'));
  if (k === 'cents') return '$' + n.toFixed(2);
  if (k === 'days') return n + (n === 1 ? ' day' : ' days');
  return String(n);
}

/** The sheet's values now: brand goals from the brand record, the rest from the rules doc. Missing = null. */
export function goalSheet(brand = {}, rules = {}) {
  const b = brand || {}, r = rules || {};
  const out = { goal_metric: ['cpa', 'ncpa', 'roas', 'cpl'].includes(r.goal_metric) ? r.goal_metric : 'cpa' };
  for (const k of BRAND_KEYS) out[k] = isNum(b[k]) ? +b[k] : null;
  for (const k of RULE_NUMBERS) out[k] = isNum(r[k]) ? +r[k] : null;
  return out;
}

/* a typed value as the worker takes it: blank is '' on the brand row (the worker then clears it), 0 in the rules doc
   (0 puts that rule back on the agency standard) */
const same = (a, b) => (isSet(a) ? +a : null) === (isSet(b) ? +b : null);
/** The fields that changed: [{ key, name, from, to, where: 'brand' | 'rules' }] in sheet order. */
export function goalChanges(before = {}, after = {}) {
  const out = [];
  if ((after.goal_metric || 'cpa') !== (before.goal_metric || 'cpa')) out.push({ key: 'goal_metric', name: NAMES.goal_metric, from: before.goal_metric, to: after.goal_metric, where: 'rules' });
  for (const k of BRAND_KEYS) if (!same(before[k], after[k])) out.push({ key: k, name: NAMES[k], from: before[k], to: after[k], where: 'brand' });
  for (const k of RULE_NUMBERS) if (!same(before[k], after[k])) out.push({ key: k, name: NAMES[k], from: before[k], to: after[k], where: 'rules' });
  return out;
}
/** Plain lines for the confirm: "Goal ROAS: 2.50x to 3.00x". */
export const changeLines = list => list.map(c => `${c.name}: ${valueText(c.key, c.from)} to ${valueText(c.key, c.to)}`);

/** A value the sheet refuses before any write, or null: a negative number, or not a number. */
export function badValue(key, v) {
  if (key === 'goal_metric') return ['cpa', 'ncpa', 'roas', 'cpl'].includes(v) ? null : 'Pick a goal measure.';
  if (v === null || v === undefined || v === '') return null;
  if (!isFinite(+v)) return NAMES[key] + ' is not a number.';
  if (+v < 0) return NAMES[key] + ' cannot be below 0.';
  return null;
}

/** The writes a goal save sends, in order: [[name, body]]. Throws on a bad value, before any write. */
export function goalWrites(id, before, after) {
  const list = goalChanges(before, after);
  for (const c of list) { const bad = badValue(c.key, c.to); if (bad) throw new Error(bad); }
  const out = [];
  for (const c of list.filter(x => x.where === 'brand')) out.push(['brand.save', { id, [c.key]: isSet(c.to) ? +c.to : '' }]);
  const rules = {};
  for (const c of list.filter(x => x.where === 'rules')) rules[c.key] = c.key === 'goal_metric' ? c.to : isSet(c.to) ? +c.to : 0;
  if (Object.keys(rules).length) out.push(['rules.save', { act: id, rules }]);
  return out;
}

/* ---------- hands off ---------- */
/** -> { on, saved }: saved false when the brand never saved it (the server default then applies). */
export function handsOffState(goals) {
  const g = goals && typeof goals === 'object' ? goals : {};
  const v = g.hands_off;
  const saved = v === true || v === false || v === 1 || v === 0 || v === 'true' || v === 'false';
  return { on: saved ? v === true || v === 1 || v === 'true' : false, saved };
}
/** The brand.save body: the whole goals object as read fresh, with hands_off set. Every other key is kept. */
export function handsOffBody(id, goals, on) {
  if (!goals || typeof goals !== 'object') throw new Error('The brand could not be read fresh. Nothing was saved.');
  return { id, goals: { ...goals, hands_off: !!on } };
}

/* ---------- costs ---------- */
export const MAX_LINES = 60;
export const HOW = Object.freeze([
  { id: 'monthly', label: 'Every month', unit: 'money' }, { id: 'weekly', label: 'Every week', unit: 'money' }, { id: 'daily', label: 'Every day', unit: 'money' },
  { id: 'quarterly', label: 'Every quarter', unit: 'money' }, { id: 'yearly', label: 'Every year', unit: 'money' }, { id: 'once', label: 'One time', unit: 'money' },
  { id: 'custom', label: 'Custom dates', unit: 'money' }, { id: 'pct_revenue', label: '% of revenue', unit: 'pct' }, { id: 'pct_spend', label: '% of ad spend', unit: 'pct' },
  { id: 'per_order', label: 'Per order', unit: 'money' },
]);
export const howOf = id => HOW.find(k => k.id === id) || HOW[0];
/** A line as PUT /api/expenses takes it (the worker's clean() reads exactly these). */
export const itemBody = x => ({ ...(x.id ? { id: x.id } : {}), name: x.name, category: x.category_label || x.category || '', kind: x.kind, amount: x.amount,
  start_date: x.start_date, end_date: x.end_date || null, is_ad_spend: !!x.is_ad_spend, notes: x.notes || '' });
/** The whole list with one change applied to the list read fresh: change(items) -> items. Refused over 60 lines. */
export function nextExpenses(fresh, change) {
  const next = change((fresh || []).slice());
  if (!Array.isArray(next)) throw new Error('Nothing to save.');
  if (next.length > MAX_LINES) throw new Error(`A brand can hold up to ${MAX_LINES} fixed cost lines. Remove an old one first.`);
  return next.map(itemBody);
}
/** A line's amount: "$1,200 every month", "3% of revenue". */
export function lineText(x) {
  const k = howOf(x.kind), n = +x.amount || 0;
  if (k.unit === 'pct') return n + k.label;
  return '$' + (n % 1 ? n.toFixed(2) : n.toLocaleString('en-US')) + ' ' + k.label.toLowerCase();
}
/** "Where each cost comes from": [{ name, from, value, tone }] from GET /api/expenses sources. */
export function costSources(s) {
  if (!s || s.error) return [];
  const m = v => (v == null ? null : '$' + Math.round(+v).toLocaleString('en-US'));
  const row = (name, v) => ({ name, from: v == null ? 'Missing' : 'Triple Whale', value: v == null ? null : m(v) + ' in the last 30 days', tone: v == null ? 'warn' : 'good' });
  const out = [row('Product cost', s.cogs), row('Shipping', s.ship_cost), row('Handling', s.handling), row('Payment fees', s.fees)];
  if (isSet(s.margin_pct)) out.push({ name: 'Margin set by hand', from: 'This page', value: Math.round(+s.margin_pct * (+s.margin_pct <= 1 ? 100 : 1)) + '% kept of each sale', tone: 'warn' });
  return out;
}

/* ---------- connections ---------- */
const KIND_NAME = { shopify: 'Shopify', triple_whale: 'Triple Whale', meta: 'Meta', google: 'Google', google_ads: 'Google', tiktok: 'TikTok', tiktok_ads: 'TikTok', amazon: 'Amazon', klaviyo: 'Klaviyo', pinterest: 'Pinterest' };
const KIND_SOURCE = { google_ads: 'google', tiktok_ads: 'tiktok' };
/** Shopify's state from one /api/connections client row: connected, scopes, reauth, removed or none. */
export function shopifyState(c) {
  if (!c) return { state: 'none', tone: 'quiet', label: 'Not connected', note: 'Install the app in Shopify to read store sales from Shopify.' };
  const missing = Array.isArray(c.missing_scopes) ? c.missing_scopes.filter(Boolean) : [];
  if (c.status === 'connected' && missing.length) return { state: 'scopes', tone: 'warn', label: 'Open the app in Shopify once', missing, note: 'Shopify asks the store owner for: ' + missing.join(', ') + '.' };
  if (c.status === 'connected') return { state: 'connected', tone: 'good', label: 'Connected', missing: [] };
  if (c.reconnect) return { state: 'reauth', tone: 'warn', label: 'Open the app in Shopify once', missing: [], note: 'The store\'s sign in ran out. Its owner opens the app in Shopify once.' };
  if (c.status === 'uninstalled') return { state: 'removed', tone: 'bad', label: 'Removed', missing: [], note: 'The app was removed from the store, so store sales stopped updating.' };
  return { state: 'none', tone: 'quiet', label: 'Not connected', missing: [], note: 'Install the app in Shopify to read store sales from Shopify.' };
}
/** One row per source: { id, name, tone, label, note, missing, lastSync, error, days, install } */
export function connectionRows(brand, shop) {
  const list = (brand && Array.isArray(brand.connections) ? brand.connections : []).map(c => (typeof c === 'string' ? { kind: c } : c)).filter(c => c && c.kind);
  const rows = [];
  const seen = new Set();
  for (const c of list) {
    const id = KIND_SOURCE[c.kind] || c.kind;
    if (id === 'shopify' || seen.has(id)) continue;
    seen.add(id);
    const st = String(c.status || 'connected').toLowerCase();
    const bad = st === 'disconnected' || st === 'error' || !!c.last_error;
    rows.push({ id, name: KIND_NAME[c.kind] || c.kind, tone: st === 'disconnected' ? 'bad' : bad ? 'warn' : 'good', label: st === 'disconnected' ? 'Not connected' : bad ? 'Needs a look' : 'Connected',
      note: c.label || null, missing: [], lastSync: c.last_sync || null, error: c.last_error || null, days: null, install: null });
  }
  const s = shopifyState(shop);
  const hadShop = list.some(c => c.kind === 'shopify');
  rows.unshift({ id: 'shopify', name: 'Shopify', tone: s.tone, label: s.label, note: s.note || (shop && shop.shop) || (hadShop ? 'Read through Triple Whale' : null), missing: s.missing || [], state: s.state,
    lastSync: shop ? shop.orders_sync_at || shop.last_sync_at || null : null, error: shop ? shop.orders_error || null : null, days: shop ? +shop.orders_days || 0 : null,
    install: shop && s.state !== 'connected' ? shop.install_url || null : null });
  return rows;
}

/* ---------- store source ---------- */
export const STORE_MODES = Object.freeze([
  { id: 'auto', label: 'Automatic', hint: 'Shopify once it covers the window, else Triple Whale.' },
  { id: 'tw', label: 'Triple Whale', hint: 'Always Triple Whale.' },
  { id: 'shopify', label: 'Shopify', hint: 'Always Shopify. A day Shopify lacks shows as missing everywhere, client reports too.' },
]);
/** -> { mode, label, modeLabel } from GET /api/store-source. */
export function storeView(a) {
  const mode = a && STORE_MODES.some(m => m.id === a.mode) ? a.mode : 'auto';
  return { mode, modeLabel: STORE_MODES.find(m => m.id === mode).label, label: (a && a.store_label) || null, source: (a && a.store_source) || null };
}

/* ---------- who may save what ---------- */
/** session -> { save, owner }. A client and See as client save nothing; only the owner gets the store source and hands off. */
export function perms(s) {
  const role = s && s.role;
  if (!s || role === 'client' || s.asClient) return { save: false, owner: false };
  return { save: true, owner: role === 'owner' };
}
