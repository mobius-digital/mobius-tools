/* Buying check-in: the sample world (?sample=1). The same shapes as GET /api/buying-checkin and
   GET /api/buying-checkin?act= (account-health buyingcheckin.js). Made up brands and numbers only. sampleWrite answers
   the page's writes in memory: nothing is sent anywhere. */

const TODAY = '2026-12-09';
const WIN = { from: '2026-12-02', to: '2026-12-08' }, PREV = { from: '2026-11-25', to: '2026-12-01' };
const STEP = (key, label, value, src, rate = null, rateLabel = null) => ({ key, label, value, src, rate, rateLabel });
const funnel = m => [
  STEP('cpm', 'CPM', m.spend && m.impressions ? m.spend / m.impressions * 1000 : null, 'meta'),
  STEP('freq', 'Frequency', m.impressions && m.reach ? m.impressions / m.reach : null, 'meta'),
  STEP('ctr', 'Click-through', m.clicks && m.impressions ? m.clicks / m.impressions : null, 'meta'),
  STEP('clicks', 'Clicks', m.clicks ?? null, 'meta'),
  STEP('visits', 'Site visits', m.visits ?? null, 'tw'),
  STEP('atc', 'Add to cart', m.atc ?? null, 'tw', m.atc != null && m.visits ? m.atc / m.visits : null, 'of visits'),
  STEP('checkouts', 'Checkouts started', null, null),
  STEP('purchases', 'Purchases', m.purchases ?? null, 'tw', m.purchases != null && m.visits ? m.purchases / m.visits : null, 'of visits'),
  STEP('cpp', 'Cost per purchase', m.sales ? m.spend / m.sales : null, 'tw'),
  STEP('roas', 'ROAS', m.revenue != null && m.spend ? m.revenue / m.spend : null, 'tw'),
];

const BRANDS = {
  brand_northlake_golf: {
    name: 'Northlake Golf', slug: 'northlake-golf',
    hero: { mer: 2.21, floor: 2.5, scope: 'web', store_sales: 30940, all_spend: 14000, meta_spend: 12600, sales: 236, cpa: 53.39, goal_cpa: 47, goal_roas: 2.5, new_pct: 0.79 },
    cur: { spend: 12600, impressions: 450000, reach: 160000, clicks: 7900, visits: 15600, atc: 324, purchases: 101, sales: 236, revenue: 22900 },
    prev: { spend: 11800, impressions: 430000, reach: 158000, clicks: 7500, visits: 14900, atc: 760, purchases: 210, sales: 260, revenue: 26100 },
    weak: { key: 'atc', worse: 1.27 },
    read: '2.1% of visits add to cart, down from 5.1% last week, while click-through held, so it is the site or offer, not the ads. Check the page and the price before adding money.',
    attr: { last: { orders: 236, revenue: 22900 }, first: { orders: 248, revenue: 23600 }, meta: { orders: 321, revenue: 30400 }, spend: 12600, read: 'Meta claims 36% more sales than Triple Whale. Trust Triple Whale.' },
    moves: [
      { id: 'budget:campaign:cmp_nl_cat', level: 'campaign', object: 'cmp_nl_cat', name: 'Catalog test', campaign: 'Catalog test', type: 'CBO', kind: 'cut', from: 200, to: 150, pct: 0.25, yes: true, spentToday: 42.5, spend7: 1390, sales7: 12, why: '$1,390 for 12 sales in 7 days, $116 a sale against the $47 goal (over 1.3x).' },
      { id: 'budget:adset:as_nl_412', level: 'adset', object: 'as_nl_412', name: 'Test 412 | Wedge stills', campaign: 'Testing | ABO', type: 'ABO', kind: 'cut', from: 60, to: 45, pct: 0.25, yes: true, spentToday: 18, spend7: 410, sales7: 4, why: '$410 for 4 sales in 7 days, $103 a sale against the $47 goal (over 1.3x).' },
      { id: 'budget:campaign:cmp_nl_hol', level: 'campaign', object: 'cmp_nl_hol', name: 'Holiday | CBO', campaign: 'Holiday | CBO', type: 'CBO', kind: 'hold', from: 620, to: 620, pct: 0, yes: false, spentToday: 210, spend7: 4300, sales7: 101, why: '$43 a sale over 3 and 7 days, under the $47 goal, but store MER is 2.21x, under the 2.50x floor. No raise until it holds.' },
    ],
    missing: [],
  },
  brand_summit_sticks: {
    name: 'Summit Sticks', slug: 'summit-sticks',
    hero: { mer: 3.16, floor: 2.5, scope: 'web', store_sales: 47400, all_spend: 15000, meta_spend: 15000, sales: 739, cpa: 20.3, goal_cpa: 25, goal_roas: 2.5, new_pct: 0.96 },
    cur: { spend: 15000, impressions: 750000, reach: 300000, clicks: 14300, visits: 15400, atc: 2110, purchases: 885, sales: 739, revenue: 41200 },
    prev: { spend: 14100, impressions: 720000, reach: 296000, clicks: 13600, visits: 14800, atc: 2050, purchases: 850, sales: 700, revenue: 38900 },
    weak: null,
    read: 'Nothing got worse than last week by 10% or more. 5.7% of visits buy.',
    attr: { last: { orders: 739, revenue: 41200 }, first: { orders: 1010, revenue: 52800 }, meta: { orders: 718, revenue: 40400 }, spend: 15000, read: 'First click credits 37% more sales than last click: these ads open sales other channels close. Keep them running.' },
    moves: [
      { id: 'budget:campaign:cmp_ss_cbo2', level: 'campaign', object: 'cmp_ss_cbo2', name: 'CBO #2 | Gifting', campaign: 'CBO #2 | Gifting', type: 'CBO', kind: 'raise', from: 2100, to: 2625, pct: 0.25, yes: true, spentToday: 640, spend7: 13400, sales7: 650, why: '$21 a sale over 3 days and $21 over 7 days, under the $25 goal, 650 sales. Store MER 3.16x holds the 2.50x floor.' },
      { id: 'budget:adset:as_ss_np', level: 'adset', object: 'as_ss_np', name: 'Holiday | New people', campaign: 'Holiday ABO', type: 'ABO', kind: 'hold', from: 150, to: 150, pct: 0, yes: false, spentToday: 60, spend7: 1050, sales7: 20, why: '$1,050 for 20 sales, $53 a sale against the $25 goal. A New people budget is never cut for weak ROAS: it needs new ads.' },
    ],
    missing: [],
  },
  brand_copper_kettle_pets: {
    name: 'Copper Kettle Pets', slug: 'copper-kettle-pets',
    hero: { mer: null, floor: 2.5, scope: null, store_sales: null, all_spend: null, meta_spend: 1240, sales: null, cpa: null, goal_cpa: 50, goal_roas: 2.5, new_pct: null },
    cur: { spend: 1240, impressions: 20600, reach: 9800, clicks: 240 },
    prev: { spend: 1180, impressions: 17000, reach: 8800, clicks: 220 },
    weak: { key: 'cpm', worse: 0.13 },
    read: 'Cost per 1,000 views is $60.19, up from $69.41 last week, so new creative, not more money.',
    attr: { last: null, first: null, meta: { orders: 17, revenue: 1100 }, spend: 1240, read: 'Only Meta’s own count today. Triple Whale has no sales for these ads yet.' },
    moves: [],
    missing: ['Triple Whale is not connected for this brand, so store MER, sales, cost per sale and the site funnel are missing. Meta’s numbers are shown.'],
  },
};
BRANDS.brand_copper_kettle_pets.read = 'Cost per 1,000 views is $60.19, up 13% on last week, so the ads are costing more to show: new creative, not more money.';

let DEC = {}, RULES = {};
const decided = act => Object.values(DEC[act] || {}).length;

export function sampleChips() {
  return { asOf: new Date().toISOString(), today: TODAY, slot: TODAY + ':am', window: WIN,
    brands: Object.entries(BRANDS).map(([act_id, b]) => ({ act_id, name: b.name, slug: b.slug, mer: b.hero.mer, floor: b.hero.floor, goal_cpa: b.hero.goal_cpa,
      budget_open: b.moves.filter(m => m.yes).length, decided: decided(act_id), decided_budget: Object.keys(DEC[act_id] || {}).filter(k => k.startsWith('budget:')).length, tw: !b.missing.length })),
    errors: [] };
}
/** GET /api/buying-checkin?act= : the calls half (store MER and goals, budget moves, this check-in's decisions). */
export function sampleCalls(act, slot) {
  const b = BRANDS[act] || BRANDS.brand_northlake_golf;
  const x = b.hero;
  return { part: 'calls', asOf: new Date().toISOString(), today: TODAY, slot: slot || TODAY + ':am', act_id: act, name: b.name, window: WIN,
    hero: { mer: x.mer, floor: x.floor, scope: x.scope, goal_cpa: x.goal_cpa, goal_roas: x.goal_roas },
    moves: b.moves, decisions: { ...((DEC[act] || {})) }, rules: { ...RULES }, errors: [] };
}
/** GET /api/buying-checkin?act=&part=why : the why half (store hero, funnel, credit). */
export function sampleWhy(act) {
  const b = BRANDS[act] || BRANDS.brand_northlake_golf;
  return { part: 'why', asOf: new Date().toISOString(), act_id: act, name: b.name, window: WIN, prev: PREV, hero: b.hero,
    funnel: { cur: funnel(b.cur), prev: funnel(b.prev), weak: b.weak, read: b.read, not_wired: ['checkouts'] }, attr: b.attr,
    missing: b.missing, errors: [] };
}
/** Both halves in one (?part=all). */
export function sampleBrand(act, slot) { return { ...sampleCalls(act, slot), ...sampleWhy(act), part: 'all', slot: slot || TODAY + ':am', decisions: { ...((DEC[act] || {})) }, rules: { ...RULES } }; }

/* the writes, in memory */
const BUDGET = {};
for (const b of Object.values(BRANDS)) for (const m of b.moves) BUDGET[m.object] = m.from;
let N = 0;
export function sampleWrite(name, body = {}) {
  const ok = x => Promise.resolve({ ok: true, ...x });
  if (name === 'meta.check') {
    const from = BUDGET[body.object];
    const step = body.kind === 'budget' && from != null ? [{ field: 'daily_budget', from: from * 100, to: Math.round(body.amount * 100) }] : [];
    return ok({ before: body.kind === 'budget' ? { daily_budget: from != null ? from * 100 : null } : { status: 'ACTIVE' }, step, summary: 'Sample check.' });
  }
  if (name === 'meta.write') {
    if (body.kind === 'budget') BUDGET[body.object] = body.amount;
    return ok({ write: 'mw_sample' + (++N), summary: body.kind === 'budget' ? `Sample: budget set to $${body.amount}/day.` : 'Sample: turned off.' });
  }
  if (name === 'meta.undo') return ok({ summary: 'Sample: put back.' });
  if (name === 'checkin.decide') {
    const d = (DEC[body.act] ||= {});
    if (body.decision === 'clear') delete d[body.move_id];
    else d[body.move_id] = { kind: body.kind || null, decision: body.decision, note: body.note || null, write_id: body.write_id || null, by: 'sam@example.com', at: new Date().toISOString() };
    return ok({ decision: d[body.move_id] || null });
  }
  if (name === 'checkin.rule') {
    if (body.answer === 'clear') delete RULES[body.key]; else RULES[body.key] = { decision: body.answer, by: 'sam@example.com', at: new Date().toISOString() };
    return ok({ rule: RULES[body.key] || null });
  }
  return ok({});
}
export const _resetSample = () => { DEC = {}; RULES = {}; };
