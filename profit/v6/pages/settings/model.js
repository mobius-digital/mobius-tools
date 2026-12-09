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
     perms(session, brand)          who may save what: the owner all, the team goals and costs, a client its own goals
     costSources(sources)           "Where each cost comes from", from GET /api/expenses sources */

import { numText } from '../../kit/number.js';
import { HANDS_OFF_DEFAULT, can, viewOnly } from '../../session.js';
import { APP_NAME, OWN_ATTR_MODE } from '../../config.js';

export const SECTIONS = Object.freeze([
  { id: 'goals', label: 'Goals and ad rules' },
  { id: 'costs', label: 'Costs' },
  { id: 'connections', label: 'Connections' },
  { id: 'store', label: 'Store source' },
  { id: 'handsoff', label: 'Hands off' },
  /* the new look only (categories7.js, 2026-12-06): Shopify collections and custom categories for Customers > Value */
  { id: 'categories', label: 'Categories', v7: true },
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

/* SALES CHANNELS THAT COUNT IN MER (Cole 2026-12-07): a brand setting in the rules doc (mer_channels), saved on its
   own (rules.save { act, rules: { mer_channels } }) the moment a box is ticked. The online store always counts and is
   shown ticked and locked. Amazon ads follow the Amazon box (metrics.js adSpend). Replaces the per person switch Home had. */
export const MER_CHANNEL_CHOICES = Object.freeze([
  { id: 'amazon', label: 'Amazon', note: 'Amazon sales join Store sales, and Amazon ads join Ad spend' },
  { id: 'tiktok_shop', label: 'TikTok Shop', note: 'TikTok Shop orders join Store sales' },
]);
/** The saved list, cleaned (known ids only, in order). */
export const merChannelsOf = v => (Array.isArray(v) ? MER_CHANNEL_CHOICES.map(c => c.id).filter(id => v.includes(id)) : []);
/** The list after one box changes. */
export const merChannelsNext = (cur, id, on) => merChannelsOf(on ? [...merChannelsOf(cur), id] : merChannelsOf(cur).filter(x => x !== id));
/** 'Online store only' / 'Online store plus Amazon and TikTok Shop'. */
/* WHICH SALES CHANNELS THE CLIENT DAILY SHOWS (2026-12-09): rules doc daily_channels, saved on its own (rules.save
   { act, rules: { daily_channels } }) the moment a box moves. Online store is always the Sales line; each ticked
   channel is its own line under it. Never saved (null) = the online store, plus Amazon while Triple Whale has Amazon
   orders this month (account-health dailychannels.js extraChannels). Keep the ids in step with that file. */
export const DAILY_CHANNEL_CHOICES = Object.freeze([
  { id: 'amazon', label: 'Amazon', note: 'Triple Whale’s Amazon orders' },
  { id: 'tiktok_shop', label: 'TikTok Shop', note: 'Shopify orders from TikTok Shop' },
  { id: 'whatnot', label: 'Whatnot', note: 'Shopify orders from Whatnot' },
  { id: 'pos', label: 'In person', note: 'Shopify POS sales' },
  { id: 'draft', label: 'Draft orders', note: 'Orders made by hand in Shopify' },
]);
/** The saved list, cleaned; null stays null (never saved). */
export const dailyChannelsOf = v => (Array.isArray(v) ? DAILY_CHANNEL_CHOICES.map(c => c.id).filter(id => v.includes(id)) : null);
/** The list after one box changes (a never-saved list starts from what the daily shows now: `shown`). */
export const dailyChannelsNext = (cur, id, on) => { const base = dailyChannelsOf(cur) || []; return dailyChannelsOf(on ? [...base, id] : base.filter(x => x !== id)); };
/** 'Online store only' / 'Online store, plus Amazon and Whatnot on their own lines'. */
export const dailyChannelsText = cur => { const n = (dailyChannelsOf(cur) || []).map(id => DAILY_CHANNEL_CHOICES.find(c => c.id === id).label); return n.length ? 'Online store, plus ' + n.join(' and ') + ' on ' + (n.length === 1 ? 'its own line' : 'their own lines') : 'Online store only'; };
export const merChannelsText = cur => { const n = merChannelsOf(cur).map(id => MER_CHANNEL_CHOICES.find(c => c.id === id).label); return n.length ? 'Online store plus ' + n.join(' and ') : 'Online store only'; };

/* how each value prints, and its plain name. A platform goal is in the brand's goal measure (platformKind). */
const KIND = { target_roas: 'ratio', cr_judge_x: 'x', cr_cut_zero_x: 'x', cr_cut_spend_x: 'x', cr_cut_cpa_x: 'x',
  target_cpa: 'money', goal_ncpa: 'money', goal_cpl: 'cents', judge_spend: 'money', cr_min_days: 'days', judge_days: 'days', cr_scale_buys: 'count' };
export const PLATFORM_KEYS = Object.freeze(['goal_meta', 'goal_google', 'goal_tiktok']);
/** A platform goal's unit in a goal measure: a ratio for ROAS, money for a cost (cents for cost per lead). */
export const platformKind = measure => (measure === 'roas' ? 'ratio' : measure === 'cpl' ? 'cents' : 'money');
const kindOf = (key, measure) => (PLATFORM_KEYS.includes(key) ? platformKind(measure || 'cpa') : KIND[key] || 'count');
export const NAMES = Object.freeze({
  goal_metric: 'Goal measure', target_roas: 'Goal ROAS', target_cpa: 'Goal cost per sale', goal_ncpa: 'Goal cost per new customer', goal_cpl: 'Goal cost per lead',
  goal_meta: 'Meta goal', goal_google: 'Google goal', goal_tiktok: 'TikTok goal',
  cr_judge_x: 'Wait, times the goal', cr_min_days: 'Wait, days', cr_scale_buys: 'Scale at results', cr_cut_zero_x: 'Cut with no result, times the goal',
  cr_cut_spend_x: 'Cut when spent, times the goal', cr_cut_cpa_x: 'Cut when over the goal cost by', judge_days: 'Judge a test after days', judge_spend: 'Judge a test after spend',
});

const isNum = v => v !== null && v !== undefined && v !== '' && typeof v !== 'boolean' && isFinite(+v);
/** A value the sheet treats as set: a number over 0 (0 or blank is "Not set", the worker's own default). */
export const isSet = v => isNum(v) && +v > 0;
/* typed text that is not a number (a number box with bad input hands the page NaN) */
const isBad = v => v !== null && v !== undefined && v !== '' && !isNum(v);

/** 'Not set', '2.50x', '$35', '$0.75', '3 days', '1.5x'. measure: the goal measure a platform goal is in. */
export function valueText(key, v, measure) {
  if (key === 'goal_metric') return (GOAL_METRICS.find(m => m.id === v) || { label: 'Cost per sale' }).label;
  if (isBad(v)) return 'Not a number';
  if (!isSet(v)) return 'Not set';
  const k = kindOf(key, measure), n = +v;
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
   (0 puts that rule back on the agency standard). Text that is not a number is never the same as anything. */
const same = (a, b) => !isBad(a) && !isBad(b) && (isSet(a) ? +a : null) === (isSet(b) ? +b : null);

/** The values a save sends. A goal measure change clears every platform goal still holding its old number (it was
    in the old unit: 2.2 as a ROAS is not $2.20 a sale); one typed again after the change is kept. */
export function effectiveAfter(before = {}, after = {}) {
  const out = { ...after };
  if ((after.goal_metric || 'cpa') !== (before.goal_metric || 'cpa')) {
    for (const k of PLATFORM_KEYS) if (isSet(before[k]) && same(before[k], after[k])) out[k] = null;
  }
  return out;
}

/** The fields that changed, in sheet order: [{ key, name, from, to, where: 'brand' | 'rules', fromMeasure, toMeasure, cleared }] */
export function goalChanges(before = {}, after0 = {}) {
  const after = effectiveAfter(before, after0);
  const fm = before.goal_metric || 'cpa', tm = after.goal_metric || 'cpa';
  const out = [];
  const add = (k, where, extra = {}) => out.push({ key: k, name: NAMES[k], from: before[k], to: after[k], where, fromMeasure: fm, toMeasure: tm, ...extra });
  if (tm !== fm) add('goal_metric', 'rules');
  for (const k of BRAND_KEYS) if (!same(before[k], after[k])) add(k, 'brand');
  for (const k of RULE_NUMBERS) {
    if (same(before[k], after[k])) continue;
    add(k, 'rules', PLATFORM_KEYS.includes(k) && tm !== fm && !isSet(after[k]) && isSet(before[k]) ? { cleared: true } : {});
  }
  return out;
}
/** Plain lines for the confirm: "Goal ROAS: 2.50x to 3.00x", "Meta goal: 2.20x to Not set (cleared: it was a ROAS goal)". */
export const changeLines = list => list.map(c => `${c.name}: ${valueText(c.key, c.from, c.fromMeasure)} to ${valueText(c.key, c.to, c.toMeasure)}`
  + (c.cleared ? ` (cleared: it was a ${(GOAL_METRICS.find(m => m.id === c.fromMeasure) || {}).label} goal)` : ''));

/* the sane range of each box: [max, whole number only] */
const RANGE = { target_roas: [20], cr_judge_x: [20], cr_cut_zero_x: [20], cr_cut_spend_x: [20], cr_cut_cpa_x: [20],
  cr_min_days: [365, true], judge_days: [365, true], cr_scale_buys: [1000, true], target_cpa: [100000], goal_ncpa: [100000], goal_cpl: [10000], judge_spend: [1000000] };
/** A value the sheet refuses before any write, or null: not a number, below 0, over its range, a part day.
    measure: the goal measure the platform goals are in. */
export function badValue(key, v, measure) {
  if (key === 'goal_metric') return ['cpa', 'ncpa', 'roas', 'cpl'].includes(v) ? null : 'Pick a goal measure.';
  if (v === null || v === undefined || v === '') return null;
  if (!isNum(v)) return NAMES[key] + ' is not a number.';
  const n = +v;
  if (n < 0) return NAMES[key] + ' cannot be below 0.';
  const [max, whole] = PLATFORM_KEYS.includes(key) ? [measure === 'roas' ? 20 : 100000] : RANGE[key] || [1000000];
  if (n > max) return `${NAMES[key]} cannot be over ${valueText(key, max, measure)}.`;
  if (whole && n % 1) return NAMES[key] + ' is a whole number.';
  return null;
}
/** Every refusal in a set of changes (empty when it can be saved). */
export const badChanges = list => list.map(c => badValue(c.key, c.to, c.toMeasure)).filter(Boolean);

/** The writes a goal save sends, in order: [[name, body]]. Throws on a bad value, before any write. */
export function goalWrites(id, before, after) {
  const list = goalChanges(before, after);
  const bad = badChanges(list);
  if (bad.length) throw new Error(bad.join(' '));
  const out = [];
  /* act, not id: write.js puts it in the path all the same, and a client login may send only the brand fields plus
     act (brandguard BRAND_FIELDS); an id key would be refused for a client */
  for (const c of list.filter(x => x.where === 'brand')) out.push(['brand.save', { act: id, [c.key]: isSet(c.to) ? +c.to : '' }]);
  const rules = {};
  for (const c of list.filter(x => x.where === 'rules')) rules[c.key] = c.key === 'goal_metric' ? c.to : isSet(c.to) ? +c.to : 0;
  if (Object.keys(rules).length) out.push(['rules.save', { act: id, rules }]);
  return out;
}
/** The plain names one write saved: brand.save { id, target_roas } -> ['Goal ROAS']. */
export const savedNames = (name, body) => Object.keys(name === 'rules.save' ? (body && body.rules) || {} : body || {}).filter(k => k in NAMES).map(k => NAMES[k]);

/** The words a failed save shows. A sign in or rights refusal says so plainly and keeps the names of what saved
    before it (a goal save that stopped part way). */
export function errText(e) {
  if (e && (e.status === 401 || e.status === 403)) {
    const why = e.status === 403 ? 'This login is not allowed to change that.' : 'Your sign in ran out. Sign in again, then save.';
    return e.saved && e.saved.length ? why + ' Saved before it stopped: ' + e.saved.join(', ') + '. The rest was not saved.' : why;
  }
  return (e && e.message) || 'No answer from the server.';
}
/** A cost change on a line that is no longer in the fresh list: refused before any write, said plainly. */
export const goneError = msg => Object.assign(new Error(msg), { gone: true });

/* ---------- hands off ---------- */
const flagOf = v => (v === true || v === 1 || v === 'true' ? true : v === false || v === 0 || v === 'false' ? false : null);
/** -> { on, saved }: saved false when the brand never saved it; then the server's own default list decides
    (profit/worker/src/handsoff.js HANDS_OFF_DEFAULT, mirrored in session.js). */
export function handsOffState(goals, id) {
  const g = goals && typeof goals === 'object' ? goals : {};
  const f = flagOf(g.hands_off);
  return { on: f != null ? f : HANDS_OFF_DEFAULT.includes(String(id || '')), saved: f != null };
}
const plainObject = g => !!g && typeof g === 'object' && !Array.isArray(g);
/** The brand.save body: the whole goals object as read fresh, with hands_off set. Every other key is kept.
    Throws unless the fresh goals is an object: never { hands_off } alone. */
export function handsOffBody(id, goals, on) {
  if (!plainObject(goals)) throw new Error('The brand could not be read fresh. Nothing was saved.');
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
export const itemBody = x => ({ ...(x.id ? { id: x.id } : {}), name: x.name, category: x.category_label || x.category || '', kind: x.kind, amount: +x.amount,
  start_date: x.start_date, end_date: x.end_date || null, is_ad_spend: !!+x.is_ad_spend, is_marketing_cost: !+x.is_ad_spend && !!+x.is_marketing_cost, notes: x.notes || '' });
/** What a cost line counts as, in words. Ad spend and Marketing cost never both: ad spend wins. */
export const countsAsText = x => (x && +x.is_ad_spend ? 'Ad spend' : x && +x.is_marketing_cost ? 'Marketing cost' : 'Cost');
/** Typed amount text the worker reads as the same number: digits with at most one point ("1e3" and "-5" refused). */
export const amountOk = t => /^(\d+(\.\d+)?|\.\d+)$/.test(String(t == null ? '' : t).trim());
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
/* The new look (2026-12-02): proper names and the nearest logo for sources the old list showed as raw ids (gsc, ga4,
   asana). An unknown id is shown title-cased, never raw. */
const KIND_FULL = { ...KIND_NAME, google: 'Google Ads', google_ads: 'Google Ads', ga4: 'Google Analytics', gsc: 'Google Search Console', asana: 'Asana', drive: 'Google Drive',
  frame: 'Frame.io', air: 'Air', slack: 'Slack', attentive: 'Attentive', snapchat: 'Snapchat', postscript: 'Postscript', gorgias: 'Gorgias', recharge: 'Recharge', youtube: 'YouTube' };
const KIND_LOGO = { ga4: 'google_analytics', gsc: 'google' };
const titleCase = id => String(id).replace(/[_-]+/g, ' ').replace(/(^|\s)([a-z])/g, (m, sp, ch) => sp + ch.toUpperCase());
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
export function connectionRows(brand, shop, { plain = false } = {}) {
  const list = (brand && Array.isArray(brand.connections) ? brand.connections : []).map(c => (typeof c === 'string' ? { kind: c } : c)).filter(c => c && c.kind);
  const rows = [];
  const seen = new Set();
  for (const c of list) {
    const id = KIND_SOURCE[c.kind] || c.kind;
    if (id === 'shopify' || seen.has(id)) continue;
    seen.add(id);
    const st = String(c.status || 'connected').toLowerCase();
    const bad = st === 'disconnected' || st === 'error' || !!c.last_error;
    rows.push({ id, logo: plain ? KIND_LOGO[id] || id : id, name: plain ? KIND_FULL[c.kind] || titleCase(c.kind) : KIND_NAME[c.kind] || c.kind, tone: st === 'disconnected' ? 'bad' : bad ? 'warn' : 'good', label: st === 'disconnected' ? 'Not connected' : bad ? 'Needs a look' : 'Connected',
      note: c.label || null, missing: [], lastSync: c.last_sync || null, error: c.last_error || null, days: null, install: null });
  }
  const s = shopifyState(shop);
  const hadShop = list.some(c => c.kind === 'shopify');
  rows.unshift({ id: 'shopify', logo: 'shopify', name: 'Shopify', tone: s.tone, label: s.label, note: s.note || (shop && shop.shop) || (hadShop ? 'Read through Triple Whale' : null), missing: s.missing || [], state: s.state,
    lastSync: shop ? shop.orders_sync_at || shop.last_sync_at || null : null, error: shop ? shop.orders_error || null : null, days: shop ? +shop.orders_days || 0 : null,
    install: shop && s.state !== 'connected' ? shop.install_url || null : null });
  return rows;
}

/* ---------- read times (audit 12-06) ---------- */
/** A stored time as a real instant: D1's "2026-12-07 01:00:00" is UTC with no zone mark, so it read as local time
    (Shopify showed "Dec 7, 1:00 AM" on Dec 6). A time with a zone or a Z is left as it is. */
export function asUtc(t) {
  const s = String(t || '').trim();
  if (!s) return null;
  return /^\d{4}-\d\d-\d\d[ T]\d\d:\d\d(:\d\d(\.\d+)?)?$/.test(s) ? s.replace(' ', 'T') + 'Z' : s;
}
/** The newer of two read times (the connection row's own stamp can sit weeks behind the sync's last read). */
export function newest(...ts) {
  let best = null, at = -Infinity;
  for (const t of ts) { const u = asUtc(t), n = u ? Date.parse(u) : NaN; if (Number.isFinite(n) && n > at) { at = n; best = u; } }
  return best;
}
export const FRESH_HOURS = 48;
/** The card's answer from the reads themselves, never from "connected" alone (audit 12-06: "Every source is reading"
    while 6 of 9 had no read reported). */
export function readAnswer(rows, now = Date.now()) {
  if (!rows.length) return 'No sources yet.';
  const fresh = rows.filter(r => r.lastSync && now - Date.parse(asUtc(r.lastSync)) <= FRESH_HOURS * 36e5).length;
  const none = rows.filter(r => !r.lastSync).length;
  if (fresh === rows.length) return 'Every source read in the last 2 days.';
  const parts = [fresh + ' of ' + rows.length + ' read in the last 2 days.'];
  if (none) parts.push(none === 1 ? '1 has never reported a read.' : none + ' have never reported a read.');
  return parts.join(' ') + ' The rows that need a look come first.';
}

/* ---------- store source ---------- */
export const STORE_MODES = Object.freeze([
  { id: 'auto', label: 'Automatic', hint: 'Shopify once it holds every order in the dates a page reads (Shopify keeps 60 days without the extra permission), else Triple Whale.' },
  { id: 'tw', label: 'Triple Whale', hint: 'Always Triple Whale.' },
  { id: 'shopify', label: 'Shopify', hint: 'Always Shopify. A day Shopify lacks shows as missing everywhere, client reports too.' },
]);
/** -> { mode, label, modeLabel } from GET /api/store-source. */
export function storeView(a) {
  const mode = a && STORE_MODES.some(m => m.id === a.mode) ? a.mode : 'auto';
  return { mode, modeLabel: STORE_MODES.find(m => m.id === mode).label, label: (a && a.store_label) || null, source: (a && a.store_source) || null };
}

/* ---------- attribution source (own tracking PR 4) ---------- */
export const ATTR_MODES = Object.freeze([
  { id: 'tw', label: 'Triple Whale', hint: 'Sales, ROAS and CPA credited by Triple Whale. The default.' },
  { id: OWN_ATTR_MODE, label: APP_NAME + ' tracking', hint: 'Our own pixel and order join. Waits until the brand passes its tracking checks.' },
]);
/** -> { mode, modeLabel, from, share, orders, gate } from GET /api/attr-source. */
export function attrView(a) {
  const mode = a && a.mode === OWN_ATTR_MODE ? OWN_ATTR_MODE : 'tw';
  const c = (a && a.coverage_14d) || {};
  return { mode, modeLabel: ATTR_MODES.find(m => m.id === mode).label, from: (a && a.lc_from) || null,
    share: c.share == null ? null : c.share, orders: c.orders || 0, gate: !!(a && a.gate) };
}

/** The team only (review 8): a client and See as client never get the block. Its read is team only, and it names
    Triple Whale, which stays off client screens. */
export const attrVisible = P => !!(P && P.team);

/* ---------- who may save what ---------- */
/** (session, brand) -> { save, team, owner }.
    save: Goals and ad rules. The team (session.js can), and a real client login on its own brand (Cole, 2026-11-26:
    clients change their own goals and ad rules; the server already lets them and logs it in the Change Log as the
    client). Never See as client (the flag or a preview), a view only or look and approve login, or a hands off brand.
    team: Costs and the attribution block, the team only. owner: the store source and hands off. */
export function perms(s, brand = null) {
  return { save: can(s) || clientMayEditGoals(s, brand), team: can(s), owner: can(s, 'owner') };
}
/** A real client login changing its own brand's goals and ad rules (see perms). */
export function clientMayEditGoals(s, brand) {
  if (!s || s.role !== 'client' || s.realRole !== 'client' || s.asClient || s.preview) return false;
  const me = s.me || {};
  if (viewOnly(s) || (me.client && (me.client.readOnly === true || me.client.hq === true))) return false;
  if (!brand || !brand.id || brand.handsOff) return false;
  return (s.brands || []).some(b => b && b.id === brand.id);
}
/* The sections a client and See as client get (2026-12-01 audit, ISO-4): Connections, Store source and Hands off are
   the agency's (their reads are team only, so they would only fail). */
const CLIENT_SECTIONS = Object.freeze(['goals', 'costs']);
/** The sections this person sees, in order. */
export const sectionsFor = (s, look = 'v7') => (s && (s.role === 'client' || s.asClient) ? SECTIONS.filter(x => CLIENT_SECTIONS.includes(x.id)) : SECTIONS).filter(x => look === 'v7' || !x.v7);
/** The section to open: the asked one when this person has it, else the first. look 'v6': the old look's sections. */
export const sectionFor = (id, s, look = 'v7') => { const list = sectionsFor(s, look); return list.some(x => x.id === id) ? id : list[0].id; };
