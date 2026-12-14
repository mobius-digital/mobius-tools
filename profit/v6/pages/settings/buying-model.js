/* Brand settings > Buying calls: the pure parts (Cole 2026-12-10, "no per-brand special rules"). Every brand has the
   same switches with the same defaults; the Buying check-in's engine (account-health buyingcalls.js goalFor) reads them
   from the rules doc. Saved with rules.save (profit worker brand.js buyingKeysOf keeps exactly these keys). */

/* the agency standard each box falls back to when blank (buyingcalls.js FLOORS, MIN_STEP) */
export const BUY_STD = Object.freeze({ min_step: 20, creator_pool_floor: 50, creator_set_floor: 50 });
export const BUY_NUMBERS = Object.freeze(['mer_floor', 'min_step', 'creator_pool_floor', 'creator_set_floor']);
export const BUY_KEYS = Object.freeze([...BUY_NUMBERS, 'no_cuts', 'creator_offs', 'drop_campaigns']);

const numOr = v => (v === '' || v == null || !Number.isFinite(+v) || +v <= 0 ? null : +v);
/** The sheet the card edits, from the saved rules (absent or 0 = blank, the standard applies). Pure. */
export function buyingSheet(rules) {
  const R = rules || {};
  return {
    mer_floor: numOr(R.mer_floor), min_step: numOr(R.min_step), creator_pool_floor: numOr(R.creator_pool_floor), creator_set_floor: numOr(R.creator_set_floor),
    no_cuts: typeof R.no_cuts === 'string' ? R.no_cuts : '',
    creator_offs: R.creator_offs === 'suggest' ? 'suggest' : 'auto',
    drop_campaigns: (Array.isArray(R.drop_campaigns) ? R.drop_campaigns : []).filter(x => x && x.id).map(x => ({ id: String(x.id), from: x.from || null, name: x.name || null })),
  };
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
/** The keys that changed, ready for rules.save: { key: value }. A blank number saves 0 (the standard). Pure. */
export function buyingChanges(before, after) {
  const out = {};
  for (const k of BUY_KEYS) if (!same(before[k], after[k])) out[k] = BUY_NUMBERS.includes(k) ? (after[k] == null ? 0 : after[k]) : after[k];
  return out;
}
const usd = v => '$' + Math.round(+v).toLocaleString('en-US');
/** One line per change for the "this refreshes every suggestion" sheet. Pure. */
export function buyingLines(before, after, { goalRoas = null } = {}) {
  const ch = buyingChanges(before, after), L = [];
  const num = (k, v) => (v == null || v === 0 ? (k === 'mer_floor' ? (goalRoas ? `the goal ROAS (${goalRoas}x)` : 'not set') : `the standard (${usd(BUY_STD[k])})`) : k === 'mer_floor' ? `${v}x` : usd(v));
  const NAME = { mer_floor: 'Break-even MER', min_step: 'Smallest budget move', creator_pool_floor: 'Creator pool floor', creator_set_floor: 'Creator set floor' };
  for (const k of BUY_NUMBERS) if (k in ch) L.push(`${NAME[k]}: ${num(k, before[k])} to ${num(k, ch[k])}`);
  if ('no_cuts' in ch) L.push(ch.no_cuts ? `No budget cuts: on ("${ch.no_cuts}")` : 'No budget cuts: off, cuts can be suggested again');
  if ('creator_offs' in ch) L.push(ch.creator_offs === 'suggest' ? 'Creator sets come off only after the creator review' : 'Creator sets can come off from the check-in');
  if ('drop_campaigns' in ch) {
    const was = new Set(before.drop_campaigns.map(x => x.id)), now = new Set(ch.drop_campaigns.map(x => x.id));
    for (const x of ch.drop_campaigns) if (!was.has(x.id)) L.push(`New drop: ${x.name || x.id}${x.from ? ` from ${x.from}` : ''}`);
    for (const x of before.drop_campaigns) if (!now.has(x.id)) L.push(`No longer a new drop: ${x.name || x.id}`);
  }
  return L;
}
/** A number a box may hold: blank, or above 0 (MER up to 20x, dollars up to $10,000). -> words or null. Pure. */
export function badBuying(key, v) {
  if (v == null || v === '') return null;
  const n = +v;
  if (!Number.isFinite(n) || n <= 0) return 'A number above 0, or blank for the standard.';
  if (key === 'mer_floor' && n > 20) return 'A MER like 2.5.';
  if (key !== 'mer_floor' && n > 10000) return 'Dollars a day, up to $10,000.';
  return null;
}
