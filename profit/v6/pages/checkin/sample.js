/* Buying check-in: the sample world (?sample=1). The same shapes as GET /api/buying-checkin (the brand tiles),
   ?act=&slot= (store, goal, account), and the parts camp, launch, channels, changes, score and now
   (docs/handoffs/buying-page-contract.md). Brand 1 carries Dartee's Dec 11 numbers so the page can be judged on a
   real morning; the other two are made up. sampleWrite answers every write in memory: nothing is sent anywhere. */
import { APP_NAME } from '../../config.js';
import * as M from './model.js';

const TODAY = '2026-12-11';
const IN_APP = APP_NAME;
const DAYS6 = ['2026-12-05', '2026-12-06', '2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10'];
const lastDays = (k, end = '2026-12-10') => { const out = [], t = Date.parse(end + 'T12:00:00Z'); for (let i = k - 1; i >= 0; i--) out.push(new Date(t - i * 864e5).toISOString().slice(0, 10)); return out; };
const W = (spend, sales, cpa, thin = false) => ({ spend, sales, cpa, thin });
const pill = (tone, text) => ({ tone, text });
const set = (id, name, budget, y, d3, d7, p, changed = null) => ({ id, name, budget, y, d3, d7, pill: p, changed });

/* ---------- Dartee (brand 1): Dec 11 morning ---------- */
const DARTEE = {
  act: 'brand_dartee', name: 'Dartee', slug: 'dartee', meta_act: 'act_1001',
  store: { day: '2026-12-10', label: 'MER with Amazon', channels: ['Online store', 'Amazon'], floor: 2.5, basis: 'channels', says: 'Counts the online store and Amazon',
    y: { mer: 3.71, spend: 2204, revenue: 8185, orders: 118, new_customers: 64, cac: 34 }, d3: { mer: 3.07, spend: 6400, revenue: 19648, orders: 281, new_customers: 178, cac: 36 }, d7: { mer: 2.94, spend: 15300, revenue: 44982, orders: 643, new_customers: 403, cac: 38 }, online: { y: { mer: 3.06 }, d3: { mer: 2.49, spend: 6400, revenue: 15936, orders: 228, new_customers: 178, cac: 36 }, d7: { mer: 2.36, spend: 15300, revenue: 36108, orders: 516, new_customers: 403, cac: 38 } } },
  goal: { measure: 'roas', goal: 2.0, says: 'Goal ROAS 2.00x on Meta, about $44 a sale', cpa_line: 44 },
  campaigns: [
    { id: 'cmp_da_hol', name: 'Holiday 2026', type: 'ABO', meta: 'ABO, 3 ad sets, 6 days old', age_days: 6, is_new: true, budget: 1490,
      y: W(1299, 36, 36), d3: W(3246, 74, 44), d7: W(5961, 119, 50), pill: pill('good', 'Raise 20%'), need: true,
      changed: { who: 'Cole', via: IN_APP, at: '2026-12-10T19:07:00Z', hours_ago: 18, text: 'Video $780 to $935, Stills $360 to $430', since: { text: 'Changed today: no full day to read yet.', thin: true } }, changes_2d: 2,
      sets: [set('as_da_vid', 'Holiday | Video', 935, W(774, 22, 35), W(1950, 44, 44), W(3600, 72, 50), pill('good', 'Raise')),
        set('as_da_sti', 'Holiday | Stills', 430, W(404, 11, 37), W(1010, 22, 45), W(1880, 36, 52), pill('good', 'Raise')),
        set('as_da_cut', 'Holiday | Cutoff Dec 16', 125, W(121, 3, 40, true), W(286, 7, 43, true), W(481, 11, 44, true), pill('good', 'Raise'))],
      call: { id: 'call:cmp_da_hol', kind: 'raise', campaign: { id: 'cmp_da_hol', name: 'Holiday 2026', type: 'ABO' },
        line: 'Raise 3 ad sets 20%: $1,490 to $1,785', why: 'CPA $36 yesterday and $44 over 3 days, at the $44 goal. It took a 20% raise yesterday and got better.',
        risk: 'One ad, 291 B, takes over 80% of the Video spend. If it tires, the set falls with it.',
        writes: [
          { kind: 'budget', level: 'adset', object: 'as_da_vid', name: 'Holiday | Video', from: 935, to: 1120, big: false, spent_today: 140, note: 'CPA $35 yesterday, $44 over 3 days', suggest: false },
          { kind: 'budget', level: 'adset', object: 'as_da_sti', name: 'Holiday | Stills', from: 430, to: 515, big: false, spent_today: 72, note: 'CPA $37 yesterday, $45 over 3 days', suggest: false },
          { kind: 'budget', level: 'adset', object: 'as_da_cut', name: 'Holiday | Cutoff Dec 16', from: 125, to: 150, big: false, spent_today: 22, note: 'Thin: 7 sales in 3 days. Ends Dec 16', suggest: false }],
        yes: true, yes_label: 'Yes, all 3', your_call: false, basis: 'd3', mer: { y: 3.06, floor: 2.5 }, reads: [], cards: [], link: null, held: null, wait: null, nodata: false, thin: false } },
    { id: 'cmp_da_liz', name: 'Links Lizard Collection | Drop', type: 'CBO', meta: 'CBO, 1 ad set, new drop', age_days: 9, is_new: true, budget: 100,
      y: W(105, 2, 53, true), d3: W(357, 3, 119, true), d7: W(830, 10, 83), pill: pill('look', 'Change the ads'), need: true,
      changed: { who: 'Justin', via: 'Ads Manager', at: '2026-12-10T22:10:00Z', hours_ago: 15, text: '$75 to $100' }, changes_2d: 3,
      sets: [set('as_da_liz', 'Links Lizard | Broad US', null, W(105, 2, 53, true), W(357, 3, 119, true), W(830, 10, 83), pill('look', 'New ads'))],
      call: { id: 'call:cmp_da_liz', kind: 'fix', campaign: { id: 'cmp_da_liz', name: 'Links Lizard Collection | Drop', type: 'CBO' },
        line: 'Keep $100. Change the ads: 2 new batches being made.', why: 'A new drop keeps its budget. CPA $119 over 3 days against the $44 goal is the ads, not the money.',
        risk: null, writes: [], yes: false, yes_label: null, your_call: false, basis: 'd3', mer: null, reads: [], cards: [456, 457],
        link: { text: 'Open the 2 briefs', cards: [{ id: 'card_456', n: 456, name: 'Lizard stills' }, { id: 'card_457', n: 457, name: 'Lizard creator videos' }] }, held: null, wait: null, nodata: false, thin: true } },
    { id: 'cmp_da_cre', name: 'Creators', type: 'ABO', meta: 'ABO, 6 ad sets', age_days: 40, is_new: false, budget: 108,
      y: W(103, 4, 26), d3: W(301, 6, 50), d7: W(698, 11, 63), pill: pill('look', 'Reset to floors'), need: true, changed: null, changes_2d: 0,
      sets: [set('as_da_evan', 'Evan', 45, W(49, 0, null), W(178, 1, 178, true), W(320, 4, 80)), set('as_da_jesse', 'Jesse', 10, W(11, 3, 4), W(33, 3, 11, true), W(90, 3, 30)),
        set('as_da_caleb', 'Caleb', 11, W(13, 1, 13, true), W(41, 1, 41, true), W(78, 3, 26)), set('as_da_pool', 'Pool', 15, W(15, 0, null), W(45, 0, null), W(174, 1, 174, true)),
        set('as_da_jett', 'Jett', 12, W(15, 0, null), W(36, 0, null), W(118, 1, 118, true)), set('as_da_ant', 'Anthony', 15, W(0, 0, null), W(0, 0, null), W(0, 0, null))].map(s => ({ ...s, pill: pill('quiet', 'Reset') })),
      call: { id: 'call:cmp_da_cre', kind: 'restructure', campaign: { id: 'cmp_da_cre', name: 'Creators', type: 'ABO' },
        line: 'Reset 6 small ad sets: $108 to $125 a day', why: 'Creators run at the floors: the pool $50 a day, a creator $25. Sets under the floor never get enough to read.',
        risk: null,
        writes: [
          { kind: 'budget', level: 'adset', object: 'as_da_pool', name: 'Pool', from: 15, to: 50, big: true, spent_today: 4, note: 'Takes the ads from Jett and Anthony', suggest: false },
          { kind: 'budget', level: 'adset', object: 'as_da_caleb', name: 'Caleb', from: 11, to: 25, big: true, spent_today: 3, note: 'CPA $26, 7 days', suggest: false },
          { kind: 'budget', level: 'adset', object: 'as_da_jesse', name: 'Jesse', from: 10, to: 25, big: true, spent_today: 2, note: 'CPA $30, 7 days', suggest: false },
          { kind: 'budget', level: 'adset', object: 'as_da_evan', name: 'Evan', from: 45, to: 25, big: false, spent_today: 12, note: 'CPA $80, 7 days. This one is a cut', suggest: false },
          { kind: 'pause', level: 'adset', object: 'as_da_jett', name: 'Jett', from: 12, to: null, big: false, spent_today: 3, note: 'CPA $118, 7 days. Its ads move to the pool', suggest: false },
          { kind: 'pause', level: 'adset', object: 'as_da_ant', name: 'Anthony', from: 15, to: null, big: false, spent_today: 0, note: '0 sales in 14 days. Its ads move to the pool', suggest: false }],
        yes: true, yes_label: 'Yes, all 6', your_call: false, basis: 'd7', mer: null, reads: [], cards: [], link: null, held: null, wait: null, nodata: false, thin: false } },
    { id: 'cmp_da_cbo2', name: '[MD] CBO # 2', type: 'CBO', meta: 'CBO, 4 ad sets', age_days: 120, is_new: false, budget: 150,
      y: W(null, null, null), d3: W(null, null, null), d7: W(null, null, null), pill: pill('bad', 'No data'), need: false,
      changed: { who: 'Cole', via: IN_APP, at: '2026-12-09T06:00:00Z', hours_ago: 55, text: '$188 to $150', since: { text: 'Since Dec 9: $300 spent, 7 sales, CPA $43.', thin: false } }, changes_2d: 1, pace_read: { text: 'Spent $96 of its $150 budget yesterday.' },
      sets: [], call: { id: 'call:cmp_da_cbo2', kind: 'none', writes: [], nodata: true }, none: 'No data. This campaign could not be read today, so there is no call. Check it in Ads Manager.' },
  ],
};

/* ---------- Summit Sticks (brand 2): No data, a cut, a suggestion ---------- */
const SUMMIT = {
  act: 'brand_summit_sticks', name: 'Summit Sticks', slug: 'summit-sticks', meta_act: 'act_1002',
  store: { day: '2026-12-10', label: 'MER with Amazon', channels: ['Online store', 'Amazon'], floor: 2.5, basis: 'channels', says: 'Counts the online store and Amazon',
    y: { mer: 2.31, spend: 1840, revenue: 4250, orders: 141, new_customers: 102, cac: 18 }, d3: { mer: 2.44, spend: 6400, revenue: 15616, orders: 223, new_customers: 178, cac: 36 }, d7: { mer: 2.6, spend: 15300, revenue: 39780, orders: 568, new_customers: 403, cac: 38 },
    online: { y: { mer: 1.98 }, d3: { mer: 2.1, spend: 6400, revenue: 13440, orders: 192, new_customers: 178, cac: 36 }, d7: { mer: 2.2, spend: 15300, revenue: 33660, orders: 481, new_customers: 403, cac: 38 } } },
  goal: { measure: 'cpa', goal: 25, says: 'CPA goal $25', cpa_line: 25 },
  campaigns: [
    { id: 'cmp_ss_broad', name: 'Broad | Stills', type: 'CBO', meta: 'CBO, 2 ad sets', age_days: 60, is_new: false, budget: 600,
      y: W(null, null, null), d3: W(null, null, null), d7: W(null, null, null), pill: pill('bad', 'No data'), need: false, changed: null, changes_2d: 0, sets: [],
      call: { id: 'call:cmp_ss_broad', kind: 'none', writes: [], nodata: true }, none: 'No data. This campaign could not be read today, so there is no call. Check it in Ads Manager.' },
    { id: 'cmp_ss_test', name: 'Testing | ABO', type: 'ABO', meta: 'ABO, 3 ad sets', age_days: 30, is_new: false, budget: 180,
      y: W(171, 2, 86), d3: W(520, 9, 58), d7: W(1210, 25, 48), pill: pill('bad', 'Cut'), need: true,
      changed: { who: 'Sam', via: 'Ads Manager', at: '2026-12-09T19:00:00Z', hours_ago: 42, text: 'Test 409 $40 to $60' }, changes_2d: 3,
      sets: [set('as_ss_412', 'Test 412 | Wedge stills', 60, W(58, 0, null), W(176, 2, 88, true), W(410, 4, 103), pill('bad', 'Cut')),
        set('as_ss_409', 'Test 409 | Putter video', 60, W(62, 0, null), W(190, 1, 190, true), W(380, 3, 127), pill('look', 'Off?')),
        set('as_ss_415', 'Test 415 | Reviews', 60, W(51, 2, 26), W(154, 6, 26), W(420, 18, 23), pill('good', 'Fine'))],
      call: { id: 'call:cmp_ss_test', kind: 'cut', campaign: { id: 'cmp_ss_test', name: 'Testing | ABO', type: 'ABO' },
        line: 'Cut Test 412 33%: $60 to $40', why: 'Test 412: $410 for 4 sales in 7 days, $103 a sale against the $25 goal. First click weak too: 1 opener in 7 days.',
        risk: 'Test 409 is close to its line. It is a suggestion only, not in Yes, all.',
        writes: [
          { kind: 'budget', level: 'adset', object: 'as_ss_412', name: 'Test 412 | Wedge stills', from: 60, to: 40, big: false, spent_today: 18, note: 'CPA $103, 7 days', suggest: false },
          { kind: 'pause', level: 'adset', object: 'as_ss_409', name: 'Test 409 | Putter video', from: 60, to: null, big: false, spent_today: 20, note: 'CPA $127, 7 days. A suggestion: first click is mixed', suggest: true }],
        yes: true, yes_label: 'Yes', your_call: false, basis: 'd7', mer: null, reads: [], cards: [], link: null, held: null, wait: null, nodata: false, thin: false } },
    { id: 'cmp_ss_np', name: 'New people | Broad', type: 'CBO', meta: 'CBO, 1 ad set, New people', age_days: 90, is_new: false, budget: 900,
      y: W(880, 34, 26), d3: W(2610, 98, 27), d7: W(6100, 230, 27), pill: pill('quiet', 'Nothing to do'), need: false, changed: null, changes_2d: 0, sets: [],
      call: { id: 'call:cmp_ss_np', kind: 'none', writes: [] }, none: 'Nothing to do. CPA $27 over 7 days, a hair over the $25 goal. A New people budget is never cut.' },
  ],
};

/* ---------- Copper Kettle Pets (brand 3): 12 campaigns, almost all fine ---------- */
const CK_NAMES = ['Evergreen | Treats', 'Evergreen | Chews', 'Holiday | Gift box', 'Retargeting | 30d', 'Video | UGC', 'Stills | Reviews', 'Creators | Pool',
  'Bundle | 3 for 2', 'Puppy line', 'Senior line', 'Catalog | All', 'Search like | Broad'];
const KETTLE = {
  act: 'brand_copper_kettle_pets', name: 'Copper Kettle Pets', slug: 'copper-kettle-pets', meta_act: 'act_1003',
  store: { day: '2026-12-10', label: 'Store MER', channels: ['Online store'], floor: 2.0, basis: 'online', says: 'Counts the online store only', other: { label: 'Every channel', y: 6.12, d3: 5.88, d7: 5.71 },
    y: { mer: 2.72, spend: 3120, revenue: 8490, orders: 205, new_customers: 120, cac: 26 }, d3: { mer: 2.65, spend: 6400, revenue: 16960, orders: 242, new_customers: 178, cac: 36 }, d7: { mer: 2.58, spend: 15300, revenue: 39474, orders: 564, new_customers: 403, cac: 38 }, online: null },
  goal: { measure: 'cpa', goal: 30, says: 'CPA goal $30', cpa_line: 30 },
  campaigns: CK_NAMES.map((name, i) => {
    const budget = [400, 320, 300, 150, 280, 220, 50, 260, 180, 160, 500, 300][i];
    const spend = Math.round(budget * 0.95), cpa = [24, 27, 22, 19, 29, 31, 28, 26, 33, 30, 27, 25][i], sales = Math.round(spend / cpa);
    const base = { id: 'cmp_ck_' + i, name, type: i % 3 ? 'CBO' : 'ABO', meta: (i % 3 ? 'CBO' : 'ABO') + ', ' + (i % 3 ? (1 + (i % 3)) + ' ad sets' : '1 ad set'), age_days: 30 + i * 5, is_new: false, budget,
      y: W(spend, sales, cpa, sales < 3), d3: W(spend * 3, sales * 3, cpa), d7: W(spend * 7, sales * 7, cpa), changed: null, changes_2d: 0, sets: [] };
    if (i === 2) return { ...base, need: true, pill: pill('good', 'Raise 20%'), sets: [set('as_ck_gift', 'Gift box | Broad', 300, base.y, base.d3, base.d7, pill('good', 'Raise'))],
      call: { id: 'call:cmp_ck_2', kind: 'raise', campaign: { id: base.id, name, type: 'ABO' }, line: 'Raise Gift box | Broad 20%: $300 to $360',
        why: 'CPA $22 over 3 and 7 days, under the $30 goal, store MER over the floor.', risk: null,
        writes: [{ kind: 'budget', level: 'adset', object: 'as_ck_gift', name: 'Gift box | Broad', from: 300, to: 360, big: false, spent_today: 90, note: 'CPA $22, 3 days', suggest: false }],
        yes: true, yes_label: 'Yes', your_call: false, basis: 'd3', mer: null, reads: [], cards: [], link: null, held: null, wait: null, nodata: false, thin: false } };
    return { ...base, need: false, pill: pill('quiet', 'Nothing to do'), call: { id: 'call:' + base.id, kind: 'none', writes: [] }, none: `Nothing to do. CPA $${cpa} over 7 days against the $30 goal.` };
  }),
};

const WORLD = [DARTEE, SUMMIT, KETTLE];
const byAct = act => WORLD.find(b => b.act === act) || DARTEE;
const BUDGET = {};
for (const b of WORLD) for (const c of b.campaigns) { for (const s of c.sets || []) if (s.budget != null) BUDGET[s.id] = s.budget; for (const w of (c.call && c.call.writes) || []) if (w.kind === 'budget') BUDGET[w.object] = w.from; }
const DEC = {}, RULE = {}, LAUNCH = {}, BRIEF = {};
let N = 0;

export function _resetSample() {
  for (const k of Object.keys(DEC)) delete DEC[k];
  for (const k of Object.keys(RULE)) delete RULE[k];
  for (const k of Object.keys(LAUNCH)) delete LAUNCH[k];
  for (const k of Object.keys(BRIEF)) delete BRIEF[k];
  for (const b of WORLD) for (const c of b.campaigns) for (const w of (c.call && c.call.writes) || []) if (w.kind === 'budget') BUDGET[w.object] = w.from;
}
export const SAMPLE_ACTS = WORLD.map(b => b.act);

/* ---------- reads ---------- */
export function sampleChips() {
  return { asOf: TODAY + 'T13:05:00Z', today: TODAY, slot: TODAY + ':am', window: { from: '2026-12-10', to: '2026-12-10' },
    brands: WORLD.map(b => ({ act_id: b.act, name: b.name, slug: b.slug, mer: b.store.d7 ? b.store.d7.mer : b.store.y.mer, store: { y: b.store.y.mer, d3: b.store.d3 && b.store.d3.mer, d7: b.store.d7 && b.store.d7.mer, label: b.store.label }, floor: b.store.floor, mer_label: b.store.label,
      need: b.campaigns.filter(c => c.need).length, nodata: b.campaigns.filter(c => c.call && c.call.nodata).length, goal_cpa: b.goal.cpa_line })) };
}
export function sampleCalls(act, slot) {
  const b = byAct(act);
  const campaigns = b.campaigns.map(c => ({ ...c, meta_act: b.meta_act }));
  const need = campaigns.filter(c => c.need).length;
  const adds = campaigns.reduce((t, c) => t + ((c.call && c.call.writes) || []).filter(w => !w.suggest).reduce((s, w) => s + (w.kind === 'pause' ? -(w.from || 0) : (w.to || 0) - (w.from || 0)), 0), 0);
  const lines = { brand_dartee: 'Raise Holiday, fix the Lizard ads, reset creator budgets.', brand_summit_sticks: 'Cut one test. One campaign could not be read.', brand_copper_kettle_pets: 'Raise the gift box. Everything else holds.' };
  return { act_id: b.act, name: b.name, slot: slot || TODAY + ':am', today: TODAY, store: b.store, goal: b.goal,
    account: { need, total: campaigns.length, line: lines[b.act] || '', adds: Math.round(adds), campaigns },
    decisions: { ...(DEC[b.act] || {}) }, rules: { ...RULE } };
}

const HOL_STEPS = [
  ['spend', 'Spend a day', 'money', 1299, 1082, 993, 'Raised twice', 'quiet', [749, 1091, 870, 1025, 923, 1299]],
  ['cpm', 'CPM', 'money2', 32.76, 31.4, 31.31, 'Flat', 'quiet', [42.15, 28.86, 27.8, 30.86, 30.21, 32.76]],
  ['freq', 'Frequency', 'num2', 1.2, 1.18, 1.17, 'Flat', 'quiet', [1.13, 1.16, 1.19, 1.18, 1.15, 1.2]],
  ['ctr', 'CTR (link)', 'pct2', 0.0124, 0.0129, 0.0124, 'Flat', 'quiet', [0.0121, 0.0126, 0.0109, 0.0138, 0.0125, 0.0124]],
  ['atc', 'ATC rate', 'pct', 0.237, 0.19, 0.217, 'Holding', 'quiet', [0.2, 0.22, 0.21, 0.18, 0.19, 0.237]],
  ['co', 'Checkout rate', 'pct', 0.68, 0.64, 0.54, 'Climbing', 'good', [0.45, 0.5, 0.55, 0.6, 0.64, 0.68]],
  ['cvr', 'CVR', 'pct', 0.073, 0.055, 0.05, 'Best day yet', 'good', [0.019, 0.046, 0.059, 0.037, 0.052, 0.073]],
  ['cpa', 'CPA', 'money', 36, 44, 50, 'Under goal', 'good', [187, 50, 43, 60, 46, 36]],
];
/* the Meta pixel funnel on each sample ad: link clicks, ATC and checkouts that fit its spend and sales */
function withFunnel(camp) {
  const add = a => { const clicks = Math.round((a.spend || 0) / 1.15), atc = Math.round((a.sales || 0) * 3.4 + clicks * 0.015), co = Math.max(a.sales || 0, Math.round(atc * 0.46));
    return { ...a, impressions: clicks * 90, clicks, atc, checkouts: co, cvr: clicks ? Math.round((a.sales || 0) / clicks * 1e5) / 1e5 : null }; };
  if (camp && camp.ads) { camp.ads.top = (camp.ads.top || []).map(add); camp.ads.all = (camp.ads.all || []).map(add); }
  return camp;
}
function holidayCamp() {
  const days = DAYS6.map((date, i) => { const o = { date }; for (const s of HOL_STEPS) o[{ atc: 'atc_rate', co: 'co_rate' }[s[0]] || s[0]] = s[8][i]; o.sales = Math.round(o.spend / o.cpa); o.revenue = Math.round(o.sales * 88); return o; });
  return { id: 'cmp_da_hol', name: 'Holiday 2026', type: 'ABO', first_day: DAYS6[0], age_days: 6, goal_cpa: 44, scope: 'Whole campaign', days,
    marks: [{ date: '2026-12-09', who: 'Justin', via: 'Ads Manager', text: 'Video $465 to $650, Stills $200 to $300. Cutoff set added at $100' },
      { date: '2026-12-10', who: 'Cole', via: IN_APP, text: 'Video $780 to $935, Stills $360 to $430' }],
    steps: HOL_STEPS.map(s => ({ key: s[0], label: s[1], unit: s[2], y: s[3], recent: s[4], all: s[5], recent_label: 'Last 3 days', all_label: 'All 6 days', status: { tone: s[7], text: s[6] }, used: s[0] === 'cpa' })),
    proof: [{ text: 'Took a 20% raise yesterday and CPA got better', value: '$46 to $36' }, { text: 'MER with Amazon, 3 days', value: '3.07x' }, { text: 'Frequency on the main video', value: '1.1' }],
    risk: 'One ad, 291 B, takes over 80% of the Video spend.',
    ads: { total: 12, days: 6, line: '6 ads hold 97% of the spend or carry a flag.', rest: '6 more ads share 3% of the spend. 3 of them got under $30 in 6 days.',
      top: [
        { id: 'ad_da_291b', name: '291 B UGC', adset: 'Holiday | Video', adset_id: 'as_da_vid', flag: 'Most of the spend', spend: 4428, spend_y: 702, sales: 85, cpa: 52, first: 89, last: 85, meta: 104 },
        { id: 'ad_da_453r105', name: '453 | R1-05', adset: 'Holiday | Video', adset_id: 'as_da_vid', flag: 'Mostly last click', spend: 682, spend_y: 60, sales: 15, cpa: 45, first: 4, last: 15, meta: 19 },
        { id: 'ad_da_j01', name: 'j01 lizard flatlay', adset: 'Holiday | Stills', adset_id: 'as_da_sti', flag: 'Spend jumped yesterday', spend: 278, spend_y: 224, sales: 8, cpa: 35, first: 4, last: 8, meta: 9 },
        { id: 'ad_da_v606', name: 'v6_06 checklist caiman', adset: 'Holiday | Stills', adset_id: 'as_da_sti', flag: 'Mostly last click', spend: 201, spend_y: 30, sales: 5, cpa: 40, first: 3, last: 5, meta: 5 },
        { id: 'ad_da_453r210', name: '453 | R2-10', adset: 'Holiday | Video', adset_id: 'as_da_vid', flag: 'No sales yet', spend: 90, spend_y: 20, sales: 0, cpa: null, first: 0, last: 0, meta: 2 },
        { id: 'ad_da_cutred', name: 'Cutoff | Red Dec 16', adset: 'Holiday | Cutoff Dec 16', adset_id: 'as_da_cut', flag: 'Too early', spend: 90, spend_y: 40, sales: 2, cpa: 45, first: 1, last: 2, meta: 3 }],
      all: [['291 B UGC', 'Holiday | Video', 4428, 85], ['453 | R1-05', 'Holiday | Video', 682, 15], ['j01 lizard flatlay', 'Holiday | Stills', 278, 8], ['v6_06 checklist caiman', 'Holiday | Stills', 201, 5],
        ['453 | R2-10', 'Holiday | Video', 90, 0], ['Cutoff | Red Dec 16', 'Holiday | Cutoff Dec 16', 90, 2], ['B21 gator gift', 'Holiday | Stills', 64, 2], ['B30 belt close', 'Holiday | Stills', 41, 1],
        ['Cutoff | Black Dec 16', 'Holiday | Cutoff Dec 16', 31, 1], ['453 | R1-02', 'Holiday | Video', 22, 0], ['B08 holiday trio', 'Holiday | Stills', 18, 0], ['Cutoff | Green Dec 16', 'Holiday | Cutoff Dec 16', 12, 0]]
        .map(([name, adset, spend, sales], i) => ({ id: 'ad_da_all' + i, name, adset, status: 'ACTIVE', spend, sales, cpa: sales ? Math.round(spend / sales) : null })) },
    notes: [], errors: [] };
}
function genericCamp(b, c) {
  const y = c.y || {}, d3 = c.d3 || {}, d7 = c.d7 || {};
  const day7 = d7.spend ? d7.spend / 7 : c.budget || 100, wob = [0.92, 1.06, 0.97, 1.1, 0.9, 1.04];
  const days = lastDays(7).map((date, i) => {
    const last = i === 6, sp = Math.round(last && y.spend != null ? y.spend : day7 * wob[i % 6]), cpa = last ? y.cpa : d7.cpa ? Math.round(d7.cpa * wob[(i + 2) % 6]) : null;
    const sales = last && y.sales != null ? y.sales : cpa ? Math.round(sp / cpa) : 0;
    return { date, spend: sp, sales, revenue: sales * 60, cpa: cpa || null, cpm: 20 + i, freq: 1.2 + i * 0.03, ctr: 0.011 + i * 0.0003, atc_rate: 0.08, co_rate: 0.5, cvr: 0.03 }; });
  const last = days[days.length - 1];
  const own = { spend: [y.spend, d3.spend ? Math.round(d3.spend / 3) : null, Math.round(day7)], cpa: [y.cpa, d3.cpa, d7.cpa] };
  const steps = [['spend', 'Spend a day', 'money'], ['cpm', 'CPM', 'money2'], ['freq', 'Frequency', 'num2'], ['ctr', 'CTR (link)', 'pct2'], ['atc', 'ATC rate', 'pct'], ['co', 'Checkout rate', 'pct'], ['cvr', 'CVR', 'pct'], ['cpa', 'CPA', 'money']]
    .map(([key, label, unit]) => { const k = { atc: 'atc_rate', co: 'co_rate' }[key] || key, o = own[key] || [last[k], last[k], days[0][k]]; return { key, label, unit, y: o[0], recent: o[1], all: o[2], recent_label: 'Last 3 days', all_label: 'Last 7 days', status: { tone: 'quiet', text: 'Flat' }, used: key === 'cpa' }; });
  /* one ad per ad set, carrying that ad set's own 7 day numbers, so the ads agree with the rows above them */
  const sets = c.sets && c.sets.length ? c.sets : [{ id: c.id + '_s', name: c.name + ' | Broad', d7 }];
  const top = sets.slice(0, 6).map((s, i) => { const w = s.d7 || {}, sp = Math.round(w.spend != null ? w.spend : (d7.spend || 0) / sets.length), sl = Math.round(w.sales != null ? w.sales : (d7.sales || 0) / sets.length);
    return { id: 'ad_' + s.id + '_' + i, name: s.name + ' ad 1', adset: s.name, adset_id: s.id, flag: sl ? null : 'No sales yet', spend: sp, spend_y: s.y && s.y.spend != null ? s.y.spend : Math.round(sp / 7), sales: sl, cpa: sl ? Math.round(sp / sl) : null, first: Math.max(0, sl - 1), last: sl, meta: sl + 1 }; })
    .sort((a, b2) => b2.spend - a.spend);
  return { id: c.id, name: c.name, type: c.type, first_day: days[0].date, age_days: c.age_days, goal_cpa: b.goal.cpa_line, scope: 'Whole campaign', days, marks: [], steps,
    proof: [{ text: 'CPA over 7 days', value: d7.cpa ? '$' + d7.cpa : '-' }], risk: null,
    ads: { total: top.length, days: 7, line: 'The ads with the most spend.', rest: null, top, all: top.map(a => ({ id: a.id, name: a.name, adset: a.adset, status: 'ACTIVE', spend: a.spend, sales: a.sales, cpa: a.cpa })) },
    notes: [], errors: [] };
}
export function sampleCamp(act, id) {
  const b = byAct(act), c = b.campaigns.find(x => x.id === id);
  if (!c) return { id, errors: ['No such campaign'] };
  if (c.id === 'cmp_da_hol') return withFunnel(holidayCamp());
  if (c.call && c.call.nodata) return { part: 'camp', id, error: 'This campaign could not be read today. Check it in Ads Manager.' };
  return withFunnel(genericCamp(b, c));
}

const DARTEE_LAUNCH = {
  today: TODAY, line: '1 batch is ready and launches Dec 17. 2 batches are late. 5 have no launch date.',
  days: [['2026-12-11', 'Fri 11', ['454, 455, 456, 458 due from the makers']], ['2026-12-12', 'Sat 12', ['457 due']], ['2026-12-13', 'Sun 13', []], ['2026-12-14', 'Mon 14', []],
    ['2026-12-15', 'Tue 15', []], ['2026-12-16', 'Wed 16', ['Cutoff ads end']], ['2026-12-17', 'Thu 17', ['Launch Close Out 454 and 455', 'Order-by ads off (459)']]]
    .map(([date, label, items]) => ({ date, label, today: date === TODAY, items })),
  rows: [
    { id: 'card_448', n: 448, name: 'Christmas videos', sub: '6 ads, William', stage: 'Making', due: '2026-12-08', late: true, launch_on: null, goes: { campaign_id: 'cmp_da_hol', adset_id: 'as_da_vid', text: 'Holiday 2026 › Holiday | Video' }, can_launch: false },
    { id: 'card_446', n: 446, name: 'Best dressed stills', sub: '8 ads, Justin', stage: 'Making', due: '2026-12-08', late: true, launch_on: null, goes: { campaign_id: 'cmp_da_hol', adset_id: 'as_da_sti', text: 'Holiday 2026 › Holiday | Stills' }, can_launch: false },
    { id: 'card_456', n: 456, name: 'Lizard stills', sub: 'William', stage: 'Brief', due: TODAY, late: false, launch_on: null, goes: { campaign_id: 'cmp_da_liz', adset_id: 'as_da_liz', text: 'Links Lizard › Broad US' }, can_launch: false },
    { id: 'card_457', n: 457, name: 'Lizard creator videos', sub: 'Nomaqhawe', stage: 'Brief', due: '2026-12-12', late: false, launch_on: null, goes: null, can_launch: false },
    { id: 'card_454', n: 454, name: 'Close Out 20% stills', sub: 'Justin', stage: 'Brief', due: TODAY, late: false, launch_on: '2026-12-17', goes: null, can_launch: false },
    { id: 'card_455', n: 455, name: 'Close Out 20% videos', sub: 'Ravo', stage: 'Brief', due: TODAY, late: false, launch_on: '2026-12-17', goes: null, can_launch: false },
    { id: 'card_458', n: 458, name: 'Up & Down Collection', sub: 'William', stage: 'Review', due: TODAY, late: false, launch_on: null, goes: null, can_launch: false },
    { id: 'card_459', n: 459, name: 'Order-by ads off', sub: 'Cole', stage: 'Ready', due: '2026-12-17', late: false, launch_on: '2026-12-17', goes: { campaign_id: 'cmp_da_hol', adset_id: 'as_da_vid', text: 'Holiday 2026 › Holiday | Video' }, can_launch: true }],
  targets: [{ campaign_id: 'cmp_da_hol', campaign: 'Holiday 2026', adset_id: 'as_da_vid', adset: 'Holiday | Video', text: 'Holiday 2026 › Holiday | Video' },
    { campaign_id: 'cmp_da_hol', campaign: 'Holiday 2026', adset_id: 'as_da_sti', adset: 'Holiday | Stills', text: 'Holiday 2026 › Holiday | Stills' },
    { campaign_id: 'cmp_da_liz', campaign: 'Links Lizard Collection | Drop', adset_id: 'as_da_liz', adset: 'Links Lizard | Broad US', text: 'Links Lizard › Broad US' },
    { campaign_id: 'cmp_da_cre', campaign: 'Creators', adset_id: 'as_da_pool', adset: 'Pool', text: 'Creators › Pool' }],
  creative: {
    winners: [{ key: 'w:ad_da_j01', ad_id: 'ad_da_j01', name: 'j01 lizard flatlay', where: 'Holiday | Stills', line: 'Spend jumped to $224 yesterday. 8 sales in 6 days, CPA $35.', state: null, card: null, owner: 'William', owner_role: 'designer' },
      { key: 'w:ad_da_291b', ad_id: 'ad_da_291b', name: '291 B UGC', where: 'Holiday | Video', line: '85 sales in 6 days. It takes over 80% of the Video spend.', state: null, card: null, owner: 'Ravo', owner_role: 'editor' }],
    fresh: [{ key: 'f:cmp_da_liz', level: 'campaign', id: 'cmp_da_liz', name: 'Links Lizard Collection | Drop', line: 'CPA $119 over 3 days against a $44 goal.', state: '456 and 457 are in brief, due today and Dec 12', cards: [456, 457] },
      { key: 'f:as_da_vid', level: 'adset', id: 'as_da_vid', name: 'Holiday | Video', line: 'One ad takes over 80% of the spend.', state: 'Card 448, the Christmas videos, is late (due Dec 8)', cards: [448] },
      { key: 'f:as_da_sti', level: 'adset', id: 'as_da_sti', name: 'Holiday | Stills', line: 'Frequency 1.4 on the top 2 stills, CTR down 18% in 3 days.', state: null, cards: [], owner: 'William', owner_role: 'designer' }] },
};
export function sampleLaunch(act) {
  const b = byAct(act);
  const base = b.act === 'brand_dartee' ? DARTEE_LAUNCH : { today: TODAY, line: 'Nothing is waiting to launch.', days: DARTEE_LAUNCH.days.map(d => ({ ...d, items: [] })), rows: [], targets: [], creative: { winners: [], fresh: [] } };
  const rows = base.rows.map(r => ({ ...r, ...(LAUNCH[b.act + ':' + r.id] || {}) }));
  const mark = x => (BRIEF[b.act + ':' + x.key] === 'make' ? { ...x, state: 'Brief started' } : x);
  const keep = x => BRIEF[b.act + ':' + x.key] !== 'no';
  const made = [...base.creative.winners, ...base.creative.fresh].filter(x => BRIEF[b.act + ':' + x.key] === 'make');
  const team_post = made.length ? { n: made.length, keys: made.map(x => x.key), channel: 'C_SAMPLE', text: 'Want more of these, the cards are made:\n' + made.map((x, i) => `• William ${x.name} → card ${999 + i}`).join('\n') } : null;
  return { ...base, rows, creative: { winners: base.creative.winners.filter(keep).map(mark), fresh: base.creative.fresh.filter(keep).map(mark), ...(team_post ? { team_post } : {}) } };
}
export function sampleChannels(act) {
  const b = byAct(act);
  const m = c => ({ label: c[0], value: c[1], unit: c[2] });
  const k = b.act === 'brand_dartee' ? 1 : b.store.y.spend / 2204, sz = c => m([c[0], c[0] === 'CPA' ? c[1] : Math.round(c[1] * k), c[2]]);
  const meta = b.act === 'brand_dartee' ? [['Spend', 1720, 'money'], ['Sales', 48, 'count'], ['Revenue', 3858, 'money'], ['CPA', 36, 'money']] : [['Spend', b.store.y.spend - Math.round(342 * k) - (b.store.channels.includes('Amazon') ? Math.round(138 * k) : 0), 'money'], ['Sales', Math.round(b.store.y.orders * 0.4), 'count'], ['Revenue', Math.round(b.store.y.revenue * 0.4), 'money'], ['CPA', 28, 'money']];
  return { day: '2026-12-10', channels: [
    { key: 'meta', name: 'Meta', source: 'Triple Whale last click. Calls and changes happen here.', can: 'write', on: true, cells: meta.map(m) },
    { key: 'google', name: 'Google', source: 'Triple Whale last click. Changes happen in Ads, Google.', can: 'read', on: false, cells: [['Spend', 342, 'money'], ['Sales', 26, 'count'], ['Revenue', 2440, 'money'], ['CPA', 13, 'money']].map(sz) },
    { key: 'amazon', name: 'Amazon ads', source: 'Amazon’s own count. Read only.', can: 'read', on: b.store.channels.includes('Amazon') || b.act === 'brand_dartee', cells: [['Spend', 138, 'money'], ['Sales', 8, 'count'], ['Revenue', 448, 'money'], ['CPA', 17, 'money']].map(sz) },
    { key: 'email', name: 'Email', source: 'Klaviyo’s count so far. A campaign went to 13.8K people.', can: 'read', on: true, cells: [['Sales', 10, 'count'], ['Revenue', 877, 'money'], ['Campaigns', 662, 'money'], ['Flows', 216, 'money']].map(sz) }] };
}
export function sampleChanges(act, days = 3) {
  const r = sampleChangesAll(act, days);
  return { ...r, rows: r.rows.filter(x => String(x.at).slice(0, 10) >= r.from), more: days === 1 ? null : r.more };
}
function sampleChangesAll(act, days) {
  const b = byAct(act), from = days === 1 ? '2026-12-10' : days === 7 ? '2026-12-04' : '2026-12-08';
  if (b.act !== 'brand_dartee' && b.act !== 'brand_summit_sticks') return { from, rows: [], more: null, errors: [] };
  if (b.act !== 'brand_dartee') return { from, rows: [{ at: '2026-12-09T19:00:00Z', who: 'Sam', via: 'Ads Manager', object: 'Test 409 | Putter video', level: 'adset', campaign: 'Testing | ABO', what: 'budget', from: 40, to: 60, money: true, after: 'Yesterday: $62 spent, 0 sales', flag: '3 changes in 2 days' }], more: null, errors: [] };
  return { from, rows: [
    { at: '2026-12-10T19:07:00Z', who: 'Cole', via: IN_APP, object: 'Holiday | Video', level: 'adset', campaign: 'Holiday 2026', what: 'budget', from: 780, to: 935, money: true, after: 'Yesterday: $774 spent, 22 sales, CPA $35', flag: null },
    { at: '2026-12-10T19:07:00Z', who: 'Cole', via: IN_APP, object: 'Holiday | Stills', level: 'adset', campaign: 'Holiday 2026', what: 'budget', from: 360, to: 430, money: true, after: 'Yesterday: $404 spent, 11 sales, CPA $37', flag: null },
    { at: '2026-12-10T22:10:00Z', who: 'Justin', via: 'Ads Manager', object: 'Links Lizard Collection | Drop', level: 'campaign', campaign: 'Links Lizard Collection | Drop', what: 'budget', from: 75, to: 100, money: true, after: 'Yesterday: $105 spent, 2 sales', flag: '3 changes in 2 days' },
    { at: '2026-12-09T20:02:00Z', who: 'Justin', via: 'Ads Manager', object: 'Holiday | Video', level: 'adset', campaign: 'Holiday 2026', what: 'budget', from: 465, to: 650, money: true, after: null, flag: null },
    { at: '2026-12-09T06:00:00Z', who: 'Cole', via: IN_APP, object: '[MD] CBO # 2', level: 'campaign', campaign: '[MD] CBO # 2', what: 'budget', from: 188, to: 150, money: true, after: 'Not read today', flag: null }],
    more: '6 smaller changes: 4 Cutoff ads and 2 creator ads launched.', errors: [] };
}
/* steps 4, 6 and 7 (2026-12-17): the pipeline board, Google and TikTok, the creator roster */
export function samplePipeline(act) {
  const L = sampleLaunch(act), rows = L.rows || [];
  const cols = ['Brief', 'Making', 'Review', 'Ready', 'Scheduled'].map(stage => ({ stage, cards: rows.filter(r => (r.waiting && r.waiting.n ? 'Scheduled' : r.stage) === stage) }));
  const late = rows.filter(r => r.late).length;
  return { today: L.today, cols, total: rows.length, late, source: rows.length ? 'ai' : 'rule',
    read: rows.length ? 'Two Christmas batches are 9 days late, William\'s videos and Justin\'s stills; nudge William first, his 6 videos feed the best set. 459 is ready and goes into Holiday Video today.' : 'Nothing is late.', errors: [] };
}
export function sampleOther(act) {
  const b = byAct(act);
  if (b.act !== 'brand_dartee' && b.act !== 'brand_summit_sticks') return { channels: [], errors: [] };
  const google = b.act === 'brand_dartee' ? { key: 'google', name: 'Google', need: 1, line: '1 campaign needs a look.', rows: [
    { id: 'g1', name: 'Brand Search', type: 'SEARCH', budget: 60, spend: 402, sales: 21, revenue: 1890, cpa: 19, roas: 4.7, call: { kind: 'raise', line: 'Raise $60 to $70 a day', why: '$402 spent, 21 sales, CPA $19, 4.70x over 7 days. Goal $47 a sale.', write: { kind: 'budget', object: 'g1', amount: 70, from: 60 } } },
    { id: 'g2', name: 'PMax | Belts', type: 'PERFORMANCE_MAX', budget: 40, spend: 270, sales: 4, revenue: 300, cpa: 68, roas: 1.1, call: { kind: 'none', line: 'Near goal. Nothing to do.', why: '$270 spent, 4 sales, CPA $68, 1.11x over 7 days. Goal $47 a sale.' } }] }
    : { key: 'google', name: 'Google', need: 0, line: '2 campaigns, $310 over 7 days. Nothing to do.', rows: [] };
  return { channels: [google, ...(b.act === 'brand_dartee' ? [{ key: 'tiktok', name: 'TikTok', need: 0, rows: [], line: '1 campaign, $84 over 7 days. No TikTok calls yet.' }] : [])], errors: [] };
}
export function sampleCreators(act) {
  const b = byAct(act);
  if (b.act !== 'brand_dartee') return { rows: [], errors: [] };
  return { line: '1 creator set needs more live videos.', errors: [], rows: [
    { adset_id: 'cr1', name: 'Creator | Evan Gift Guide', who: 'Evan Gift Guide', shared: false, live: 4, spend: 310, sales: 7, cpa: 44, need: null },
    { adset_id: 'cr2', name: 'Ace | Caleb', who: 'Caleb', shared: false, live: 2, spend: 77, sales: 1, cpa: 77, need: '2 live, needs 1 more to keep the set' },
    { adset_id: 'cr3', name: 'Creators | Shared', who: 'Shared', shared: true, live: 11, spend: 420, sales: 9, cpa: 47, need: null }] };
}
export function sampleScore(act) {
  const b = byAct(act);
  if (b.act !== 'brand_dartee') return { line: 'No past calls to read yet.', items: [] };
  return { line: '1 of 2 calls that can be read worked.', items: [
    { at: '2026-12-08', result: 'worked', text: 'Dec 8: raised Caleb Griffin $9 to $11', proof: 'CPA $26 over 7 days, goal $44' },
    { at: '2026-12-09', result: 'did_not', text: 'Dec 9: raised Jett Slepak $10 to $12', proof: '$118 spent, 1 sale in 7 days' },
    { at: '2026-12-10', result: 'too_early', text: 'Dec 10: raised Holiday Video and Stills 20%', proof: 'First full day is today' },
    { at: '2026-12-10', result: 'undone', text: 'Dec 10: cut Links Lizard $100 to $75', proof: 'Raised back 4 hours later, nothing to read' }] };
}
export function sampleNow(act) {
  const b = byAct(act), k = b.act === 'brand_dartee' ? 1 : b.store.y.spend / 2204, r = v => Math.round(v * k);
  const rev = r(2410), norm = r(3020), usd0 = v => '$' + v.toLocaleString('en-US');
  const pace = [0.62, 0.55, 0.71, 0.48, 0.66];
  return { part: 'now', act_id: b.act, name: b.name, today: TODAY, hour: 14,
    now: { today_so_far: { revenue: rev, orders: r(31), spend: r(1120), mer: 2.15 }, normal_by_now: { revenue: norm, orders: r(40), spend: r(1150), mer: 2.63 }, normal_day: { revenue: r(5200), orders: r(70), spend: r(2000), mer: 2.6 },
      vs: { revenue: 0.8, orders: 0.78, spend: 0.97, mer: 0.82 }, share_of_day: 0.58, curve: 'the hourly curve of the last 5 days', last3h: { orders: r(6), normal: r(7) }, notes: [],
      site: { sessions: { now: r(1840), normal_by_now: r(2010), normal_day: r(3460), vs: 0.92 }, add_to_carts: { now: r(96), normal_by_now: r(118), normal_day: r(204), vs: 0.81 }, atc_basis: 'visits', note: '' } },
    signs: [{ level: 'med', metric: 'revenue', text: `Revenue is at 80% of a normal day by this hour (${usd0(rev)} vs about ${usd0(norm)}).` }],
    budgets: b.campaigns.filter(c => c.budget && !(c.call && c.call.nodata)).map((c, i) => ({ id: c.id, level: 'campaign', name: c.name, campaign: c.name, type: c.type, budget: c.budget, spend: Math.round(c.budget * pace[i % 5]), pace: pace[i % 5], ctr: 0.012, cpm: 22, atc: 12,
      normal: c.d7 && c.d7.spend ? Math.round(c.d7.spend / 7) : c.budget, flag: null })),
    errors: [] };
}

/* ---------- writes, in memory ---------- */
export function sampleWrite(name, body = {}) {
  const ok = x => Promise.resolve({ ok: true, ...x });
  if (name === 'meta.check') {
    const from = BUDGET[body.object];
    const step = body.kind === 'budget' && from != null ? [{ field: 'daily_budget', from: from * 100, to: Math.round(body.amount * 100) }] : [{ field: 'status', from: 'ACTIVE', to: 'PAUSED' }];
    return ok({ before: body.kind === 'budget' ? { daily_budget: from != null ? from * 100 : null } : { status: 'ACTIVE' }, step, summary: 'Sample check.' });
  }
  if (name === 'meta.write') {
    if (body.kind === 'budget') BUDGET[body.object] = body.amount;
    return ok({ write: 'mw_sample' + (++N), summary: body.kind === 'budget' ? `Sample: budget set to $${body.amount} a day.` : 'Sample: turned off.' });
  }
  if (name === 'meta.undo') return ok({ summary: 'Sample: put back.' });
  if (name === 'checkin.decide') {
    const d = (DEC[body.act] ||= {});
    if (body.decision === 'clear') delete d[body.move_id];
    else d[body.move_id] = { kind: body.kind || null, decision: body.decision, note: body.note || null, write_id: body.write_id || null, by: 'sam@example.com', at: new Date().toISOString() };
    return ok({ decision: d[body.move_id] || null });
  }
  if (name === 'checkin.rule') { if (body.answer === 'clear') delete RULE[body.key]; else RULE[body.key] = { decision: body.answer }; return ok({}); }
  if (name === 'brand.save') return ok({ ok: true });
  /* step 2: the launch prep and the launch itself (nothing is sent in the sample world) */
  if (name === 'launch.prep') return ok({ ok: true, can: true, card: { id: body.card_id, num: '459', title: 'Sample card' }, suggested: 'as_da_vid', why: 'Where this batch already launched.', warnings: [],
    ads: [1, 2, 3, 4].map(k => ({ file_id: 'f00000000000000' + k, ad: '459-' + k, name: `459-${k} | Still`, format: 'Still', video: false, thumb: null, missing: k === 4 ? ['headline'] : [], launched: [] })) });
  if (name === 'checkin.go') { const n = (body.file_ids || []).length, later = body.when && body.when !== 'now', atText = later ? M.goWhenText(body) : null;
    return ok({ ok: true, made: n, on: later ? 0 : n, waiting: later ? n : 0, at: later ? 'x' : null, at_text: atText, adset: { id: body.adset_id, name: 'Holiday | Video' },
    ads: (body.file_ids || []).map((f, i) => ({ ad_id: 'ad_s' + i, name: 'Sample ' + (i + 1), on: !later, waiting: later, write: later ? null : 'mw_sample' + i })), failed: [] }); }
  if (name === 'checkin.goStop') return ok({ ok: true, stopped: 1 });
  if (name === 'checkin.goRetry') return ok({ ok: true, again: 1, line: '1 ad goes on within 5 minutes.' });
  if (name === 'checkin.goDismiss') return ok({ ok: true, dismissed: 1 });
  if (name === 'google.check') return ok({ ok: true, dry: true, before: { budget: 60 }, after: { budget: body.amount } });
  if (name === 'google.write') return ok({ ok: true, before: { budget: 60 }, after: { budget: body.amount }, write: null });
  if (name === 'checkin.morePost') return ok({ ok: true, posted: 1, channel: 'C_SAMPLE' });
  if (name === 'checkin.launch') {
    const k = body.act + ':' + (String(body.card).startsWith('card_') ? body.card : 'card_' + body.card);
    const cur = LAUNCH[k] || {};
    if ('launch_on' in body) cur.launch_on = body.launch_on || null;
    if (body.campaign_id) { const t = DARTEE_LAUNCH.targets.find(x => x.campaign_id === body.campaign_id && x.adset_id === (body.adset_id || null)) || DARTEE_LAUNCH.targets.find(x => x.campaign_id === body.campaign_id); cur.goes = t ? { campaign_id: t.campaign_id, adset_id: t.adset_id, text: t.text } : null; }
    LAUNCH[k] = cur;
    return ok({ card: body.card, ...cur });
  }
  if (name === 'checkin.brief') { BRIEF[body.act + ':' + body.key] = body.answer; return ok({ key: body.key, answer: body.answer, card: body.answer === 'make' ? { id: 'card_sample', n: 999 } : null }); }
  return ok({ sample: true });
}
/** 30 days of store MER and spend for the trend chart (sample brands are not in the shared sample world). */
export function sampleTrend(act) {
  const b = byAct(act), seed = b.act === 'brand_dartee' ? 1 : 2, rows = [];
  const end = new Date(TODAY + 'T12:00:00Z');
  for (let i = 30; i >= 1; i--) {
    const d = new Date(end.getTime() - i * 864e5), k = 30 - i;
    const spend = Math.round(1400 + k * 28 + 260 * Math.sin(k * 0.9 + seed));
    const mer = Math.round((2.6 + 0.45 * Math.sin(k * 0.5 + seed) + (k > 22 ? 0.4 : 0)) * 100) / 100;
    rows.push({ date: d.toISOString().slice(0, 10), spend, mer, sales: Math.round(spend * mer) });
  }
  return { rows };
}
