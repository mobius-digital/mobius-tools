/* BUYING CALLS (2026-12-11). The ONE place a buying call is made. Pure: no reads, no writes, no clock.
 *
 * Why it exists: on Dec 11 Locus gave Dartee opposite calls the same morning. Three readers each had their own goal:
 *   the rule rows (profit hub.js buyerList)  brand settings: measure ROAS, Meta goal 2.0x
 *   the check-in (buyingcheckin.js)          the account row: $47 a sale, floor 2.5x, the measure ignored
 *   the morning read (buyerai.js)            the account row again, handed to a model as two bare numbers
 * Now every surface asks goalFor() for the goal (the brand's own settings: the measure it is judged on and its Meta
 * goal) and callsFor() for the calls. /api/buying-checkin serves them; /api/buyer-list drops any row the engine
 * already speaks for (reconcileRows), so the two cannot disagree.
 *
 * Cole's rules (docs/handoffs/buying-brain.md, Dec 11 Dartee call, mocks v4.1, v7, v8):
 *   - Order of a check-in: raise, fix, cut. The raise side is always looked at.
 *   - The MER floor is information on the call (yesterday, 3 days, 7 days, the brand's own MER channels), never a
 *     block. A raise under the floor still shows, marked "your call".
 *   - No tiny moves: a budget change under MIN_STEP dollars is not a call.
 *   - A new drop campaign is never cut: the call is "keep the budget, change the ads".
 *   - A young or improving budget is judged on its recent days, not a 7 day average that holds its launch day.
 *   - A call sits where the budget lives: the campaign (CBO), the ad set (ABO), an ad only for on or off.
 *   - One call per campaign, one line, and the exact Meta writes its Yes makes. Only a call with writes is a Yes.
 *   - Creator campaigns: the pool holds $50 a day, a creator's own ad set $25. Small sets go up to the floor or off
 *     (back into the pool); they never shrink.
 *   - A read on spend under 2x the goal cost of a sale is thin: gray, no call from it.
 * Attribution is Triple Whale last platform click (the caller's job); spend is Meta's. No em or en dashes in any text. */
import { rulesFor, goalOf } from '../../../profit/worker/src/brand.js';

export const STEP = 0.2;            // a raise or a cut moves a budget 20%
export const MIN_STEP = 20;         // dollars a day: a smaller move is noise
export const BIG = 0.5;             // a step over 50% asks twice (extra.big on the Meta write)
export const AT = 1;                // ratio at or over 1 = at goal
export const NEAR = 0.85;           // within 15% of goal (the recent-days rule)
export const MISS = 1 / 1.5;        // over 1.5x the goal cost
export const THIN_X = 2;            // a window under 2x the goal cost of a sale is thin
export const MIN_SALES = 3;
export const YOUNG_DAYS = 14;
export const DROP_DAYS = 45;
export const FLOORS = { pool: 50, creator: 25 };
const DROP_NAME = /\b(drop|new collection|launch)\b/i;
const CREATOR_NAME = /\bcreator|ambassador|\bace\b|trybe/i;
const POOL_NAME = /\bpool\b|ambassadors/i;
const PROSPECTING = /new people|prospect/i;

const num = v => (v == null || v === '' || !Number.isFinite(+v) ? null : +v);
const usd = v => `$${Math.round(v).toLocaleString('en-US')}`;
const xx = v => `${(Math.round(v * 100) / 100).toFixed(2)}x`;
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const noDash = s => String(s ?? '').replace(/[‒-―]/g, ', ').replace(/\s+,/g, ',');
const r5 = v => Math.round(v / 5) * 5;

/* ---------- the one goal ---------- */
/** The brand's goal, from its own settings (Brand settings > Goals and ad rules): the measure it is judged on (cpa,
 *  ncpa or roas) and the Meta goal in that measure when one is set, else the brand goal. The same rulesFor + goalOf
 *  the rule rows use, so there is one resolver. `aov` (Meta credited revenue per sale, 7 days) turns a ROAS goal into
 *  a dollar line for the thin test and for reading a window that has no revenue.
 *  -> { measure, goal, goalRoas, cpaLine, floor, merChannels, floors, minStep, noCuts, handsOff, says } */
export function goalFor(acct, doc, { aov = null } = {}) {
  const R = rulesFor(acct || {}, doc || {});
  const measure = ['cpa', 'ncpa', 'roas'].includes(R.goal_metric) ? R.goal_metric : 'cpa';
  const goal = num(goalOf(R, measure, 'meta'));
  const goalRoas = measure === 'roas' ? goal : null;
  const cpaLine = measure === 'roas' ? (goal > 0 && aov > 0 ? aov / goal : num(R.target_cpa)) : goal;
  const d = doc || {};
  const says = !(goal > 0) ? 'No goal set' : measure === 'roas' ? `Goal ${xx(goal)} ROAS on Meta${cpaLine ? ` (about ${usd(cpaLine)} a sale)` : ''}`
    : measure === 'ncpa' ? `Goal ${usd(goal)} a new customer on Meta` : `Goal ${usd(goal)} a sale on Meta`;
  return { measure, goal: goal > 0 ? goal : null, goalRoas, cpaLine: cpaLine > 0 ? cpaLine : null,
    floor: num(d.mer_floor) > 0 ? +d.mer_floor : num(R.target_roas), merChannels: R.mer_channels || [],
    floors: { pool: num(d.creator_pool_floor) > 0 ? +d.creator_pool_floor : FLOORS.pool, creator: num(d.creator_set_floor) > 0 ? +d.creator_set_floor : FLOORS.creator },
    minStep: num(d.min_step) > 0 ? +d.min_step : MIN_STEP, dropCampaigns: Array.isArray(d.drop_campaigns) ? d.drop_campaigns.map(String) : [],
    noCuts: d.no_cuts ? String(d.no_cuts) : null, handsOff: d.hands_off ? String(d.hands_off) : null,
    creatorOffs: d.creator_offs === 'suggest' ? 'suggest' : null, says };
}

/* ---------- reading one window ---------- */
/** How a window stands against the goal: 1 = on goal, over 1 = better, under 1 = worse; null = nothing spent.
 *  ROAS brands read revenue over spend; without revenue (or on cpa / ncpa) the cost of a sale against the dollar line.
 *  ncpa reads new-customer sales when the window carries them (`new`), else all sales, and the call says so. */
export function ratioOf(w, G) {
  if (!w || !(w.spend > 0) || !G || !(G.goal > 0)) return null;
  if (G.measure === 'roas' && w.revenue != null) return (w.revenue / w.spend) / G.goal;
  const sales = G.measure === 'ncpa' && w.new != null ? w.new : w.sales;
  if (!(sales > 0)) return 0;
  return G.cpaLine > 0 ? G.cpaLine / (w.spend / sales) : null;
}
export const thinOf = (w, G) => !w || !(w.spend > 0) || !(G && G.cpaLine > 0) || w.spend < THIN_X * G.cpaLine;
/** "CPA $36" or "2.18x", with gray = thin. */
export function readOf(w, G) {
  if (!w || !(w.spend > 0)) return null;
  const cpa = w.sales > 0 ? w.spend / w.sales : null, roas = w.revenue != null ? w.revenue / w.spend : null;
  return { spend: Math.round(w.spend), sales: w.sales || 0, cpa: cpa == null ? null : Math.round(cpa * 100) / 100, roas: roas == null ? null : Math.round(roas * 100) / 100,
    ratio: ratioOf(w, G), thin: thinOf(w, G) };
}
const say = (w, G) => {
  if (!w || !(w.spend > 0)) return 'no spend';
  if (G.measure === 'roas' && w.revenue != null) return xx(w.revenue / w.spend);
  return w.sales > 0 ? `${usd(w.spend / w.sales)} a sale` : `${usd(w.spend)} with no sale`;
};
/** Yesterday, 3 days, 7 days in one clause. */
const trend = (x, G) => `yesterday ${say(x.y, G)}, 3 days ${say(x.d3, G)}, 7 days ${say(x.d7, G)}`;

/** The verdict on one budget holder from its windows. Pure.
 *  -> { v: 'raise'|'miss'|'thin'|'ok', basis: 'steady'|'recent'|null, r: {y, d3, d7, d14} } */
export function judge(x, G, { ageDays = null } = {}) {
  const r = { y: ratioOf(x.y, G), d3: ratioOf(x.d3, G), d7: ratioOf(x.d7, G), d14: ratioOf(x.d14, G) };
  /* a slow set is read on 14 days when its 7 are thin */
  const slow = thinOf(x.d7, G) && x.d14 && !thinOf(x.d14, G);
  const long = slow ? x.d14 : x.d7, rl = slow ? r.d14 : r.d7;
  const short = slow ? x.d7 : x.d3, rs = slow ? r.d7 : r.d3;
  if (thinOf(long, G)) return { v: 'thin', basis: null, r, slow };
  const salesShort = (short && short.sales) || 0;
  if (rs != null && rs >= AT && rl >= AT && (long.sales || 0) >= MIN_SALES && (slow || !thinOf(short, G))) return { v: 'raise', basis: 'steady', r, slow };
  /* recent days: yesterday on goal with real sales, each window better than the longer one, 3 days within 15% */
  const improving = r.y != null && r.d3 != null && r.d7 != null && r.y >= AT && r.y > r.d3 && r.d3 >= r.d7 * 0.95;
  const young = ageDays != null && ageDays <= YOUNG_DAYS;
  if (!slow && improving && (young || r.d3 > r.d7) && r.d3 >= NEAR && !thinOf(x.y, G) && (x.y.sales || 0) >= MIN_SALES && salesShort >= MIN_SALES) return { v: 'raise', basis: 'recent', r, slow };
  if (rs != null && rs < MISS && rl < MISS && !thinOf(short, G)) return { v: 'miss', basis: null, r, slow };
  if (slow && rl < MISS) return { v: 'miss', basis: null, r, slow };
  return { v: 'ok', basis: null, r, slow };
}

/* ---------- store MER as information ---------- */
/** store = { y, d3, d7: { mer, mer_all? } , scope, channels } -> the note every budget call carries. Never a block. */
export function merNote(store, G) {
  const pick = w => (w ? num(w.mer_all) ?? num(w.mer) : null);
  const y = pick(store && store.y), d3 = pick(store && store.d3), d7 = pick(store && store.d7), floor = G && G.floor;
  const scope = store && store.channels && store.channels.length ? `store plus ${store.channels.join(' and ').replace(/_/g, ' ')}` : 'online store';
  const have = [y, d3, d7].some(v => v != null);
  const under = !!floor && have && [d3, d7].filter(v => v != null).some(v => v < floor);
  const all = `Store MER (${scope}): yesterday ${y == null ? 'not read' : xx(y)}, 3 days ${d3 == null ? 'not read' : xx(d3)}, 7 days ${d7 == null ? 'not read' : xx(d7)}${floor ? `, floor ${xx(floor)}` : ''}.`;
  return { y, d3, d7, floor: floor || null, scope, under, text: have ? all : 'Store MER is not read yet.' };
}

/* ---------- the calls ---------- */
const stepTo = (b, dir, minStep) => {
  if (dir > 0) { let to = r5(Math.max(b * (1 + STEP), b + minStep)); while (to - b < minStep) to += 5; return to; }
  /* a cut is 20%; on a budget too small for that to matter there is no cut call (it needs new ads, or comes off) */
  const to = r5(b * (1 - STEP));
  return b - to >= minStep ? to : b;
};
const W = (level, id, name, from, to, note = null) => ({ kind: 'budget', level, object: String(id), name, from, to, ...(from > 0 && Math.abs(to - from) / from > BIG ? { big: true } : {}), note: note ? noDash(note) : null });
const OFF = (level, id, name, budget, note = null) => ({ kind: 'pause', level, object: String(id), name, from: budget ?? null, to: 0, note: note ? noDash(note) : null });
/* the one short reason on a write line: "CPA $26, 7 days", "0 sales in 14 days", "CPA $36, ROAS 2.40x, 3 days" */
const cpaSay = (w, G, label) => {
  if (!w || !(w.spend > 0)) return `No spend in ${label}`;
  if (!(w.sales > 0)) return `0 sales in ${label}`;
  return `CPA ${usd(w.spend / w.sales)}${G && G.measure === 'roas' && w.revenue != null ? `, ROAS ${xx(w.revenue / w.spend)}` : ''}, ${label}`;
};
/* the window a verdict leaned on: recent = 3 days, a slow set = 14 days, else 7 */
const noteOf = (j, x, G) => (j && j.basis === 'recent' ? cpaSay(x.d3, G, '3 days') : j && j.slow ? cpaSay(x.d14, G, '14 days') : cpaSay(x.d7, G, '7 days'));
const ageOf = (first, today) => (first && today ? Math.round((Date.parse(today + 'T12:00:00Z') - Date.parse(first + 'T12:00:00Z')) / 864e5) : null);
const isOn = s => s == null || String(s).toUpperCase() === 'ACTIVE';
const sumW = (list, k) => list.reduce((t, w) => {
  const x = w[k]; if (!x) return t;
  t = t || { spend: 0, sales: 0, revenue: 0, first: 0, _rev: true };
  t.spend += x.spend || 0; t.sales += x.sales || 0; t.first += x.first || 0;
  if (x.revenue == null) t._rev = false; else t.revenue += x.revenue;
  return t;
}, null);
const fin = w => { if (!w) return null; const { _rev, ...o } = w; if (!_rev) o.revenue = null; return o; };

/* a named drop: the drop flag, the brand's drop list, or "drop / new collection / launch" in a young enough name */
const dropOf = (c, age, G) => c.drop === true || ((G && G.dropCampaigns) || []).includes(String(c.id)) || (DROP_NAME.test(c.name || '') && (age == null || age <= DROP_DAYS));
export const ageDays = ageOf;
/** New = a named drop, or a campaign that has not spent 3x the goal cost of a sale yet (FAIR_X). SPEND ONLY, no days
    (Cole 12-14: "the days don't matter, it's how much it's spent"). This is the CAMPAIGN budget call only: a new
    campaign under the line keeps its budget and the call is new ads, never a cut. Its spend is the 14 day read, which
    is its whole life while it is under YOUNG_DAYS old; an older campaign has had its life read already. With no spend
    known, a campaign under YOUNG_DAYS stays new. Pure. */
export const FAIR_X = 3;
export function spentLife(c) {
  const own = c && c.d14 && num(c.d14.spend);
  if (own != null) return own;
  const sets = (c && c.sets) || [];
  return sets.length && sets.every(s => s.d14 && num(s.d14.spend) != null) ? sets.reduce((t, s) => t + num(s.d14.spend), 0) : null;
}
export function isNewCampaign(c, age, G) {
  if (dropOf(c, age, G)) return true;
  if (age == null || age >= YOUNG_DAYS) return false;
  const spent = spentLife(c), line = G && num(G.cpaLine);
  if (spent == null || !(line > 0)) return true;
  return spent < FAIR_X * line;
}
/** A drop: flagged, listed in the brand's drop campaigns, or named one and under DROP_DAYS old. Pure. */
export const isDrop = dropOf;

/** Every call for one brand. Pure.
 *  input = { goal (goalFor), store, today, half ('am'|'pm'),
 *            campaigns: [{ id, name, status, budget (campaign budget or null), first_day, drop?, cards?,
 *                          y, d3, d7, d14, spentToday,
 *                          sets: [{ id, name, status, budget, first_day, y, d3, d7, d14, spentToday, top_share? }] }] }
 *  a window = { spend, sales, revenue?, first?, new? }.
 *  -> { goal, mer, calls: [call], covered: { campaigns: [ids], adsets: [ids] }, notes: [] }
 *  call = { id, kind: raise|move|fix|restructure|cut|off|none, campaign: {id, name, type, budget}, line, why, risk,
 *           writes: [{ kind: budget|pause, level, object, name, from, to, big? }], yes, yes_label, your_call, basis,
 *           mer, reads: { y, d3, d7 }, cards } */
export function callsFor(input) {
  const G = input.goal || {}, today = input.today || null, notes = [];
  const mer = merNote(input.store, G);
  const calls = [], covered = { campaigns: [], adsets: [] };
  /* what each budget already spent today: a cut never goes under it (it would stop the budget for the night) */
  const spentOf = new Map();
  for (const c of input.campaigns || []) { spentOf.set(`campaign:${c.id}`, +c.spentToday || 0); for (const s of c.sets || []) spentOf.set(`adset:${s.id}`, +s.spentToday || 0); }
  input = { ...input, _spent: spentOf };
  /* a budget that already moved today (input.moved: 'campaign:<id>' | 'adset:<id>' -> { from, to }) gets no second
     raise or cut the same day: one budget move a day, then read it again tomorrow */
  const movedOf = (level, id) => (input.moved && input.moved[`${level}:${id}`]) || null;
  const movedSay = m => `${usd(m.from)} to ${usd(m.to)}`;
  if (!(G.goal > 0)) notes.push('No goal is set for this brand, so there are no calls. Set it in Brand settings, Goals and ad rules.');
  if (input.blind) notes.push(input.blind);
  for (const c of input.campaigns || []) {
    if (!isOn(c.status)) continue;
    const sets = (c.sets || []).filter(s => isOn(s.status));
    covered.campaigns.push(String(c.id)); for (const s of sets) covered.adsets.push(String(s.id));
    if (!(G.goal > 0)) continue;
    const type = num(c.budget) > 0 ? 'CBO' : 'ABO';
    const cw = { y: c.y || fin(sumW(sets, 'y')), d3: c.d3 || fin(sumW(sets, 'd3')), d7: c.d7 || fin(sumW(sets, 'd7')), d14: c.d14 || fin(sumW(sets, 'd14')) };
    const first = c.first_day || sets.map(s => s.first_day).filter(Boolean).sort()[0] || null, age = ageOf(first, today);
    const budget = type === 'CBO' ? +c.budget : sets.reduce((t, s) => t + (num(s.budget) || 0), 0);
    const base = { id: `call:${c.id}`, campaign: { id: String(c.id), name: c.name, type, budget }, writes: [], yes: false, yes_label: null, your_call: false, basis: null, risk: null, cards: c.cards || [],
      mer, reads: { y: readOf(cw.y, G), d3: readOf(cw.d3, G), d7: readOf(cw.d7, G) } };
    const push = x => calls.push(finish({ ...base, ...x }, G, input));
    const spent = cw.d7 && cw.d7.spend > 0;
    if (!spent) { push({ kind: 'none', line: 'No data. No spend read in 7 days, so no call.', why: '', nodata: true }); continue; }
    if (input.blind) { push({ kind: 'none', line: 'No data. No call.', why: input.blind, nodata: true }); continue; }
    const cj = judge(cw, G, { ageDays: age });
    const isDrop = dropOf(c, age, G);
    /* a NEW campaign (a named drop, or under YOUNG_DAYS old without a fair read yet) is never a cut call: keep the budget, change
       the ads. Raises stay allowed. */
    const isNew = isNewCampaign(c, age, G);
    const newWord = isDrop ? 'A new drop' : `A new campaign (${plural(age, 'day')} old)`;
    const keepNew = why => push({ kind: 'fix', line: `Keep ${usd(budget)}. Change the ads${(c.cards || []).length ? `: ${plural(c.cards.length, 'new batch').replace('batchs', 'batches')} being made` : ''}.`,
      why, link: (c.cards || []).length ? { label: `Open the ${plural(c.cards.length, 'brief')}`, text: `Open the ${plural(c.cards.length, 'brief')}`, cards: c.cards } : null });
    const isCreator = type === 'ABO' && (CREATOR_NAME.test(c.name || '') || (sets.length > 0 && sets.filter(s => CREATOR_NAME.test(s.name || '') || POOL_NAME.test(s.name || '')).length >= sets.length / 2));

    /* a new drop that is not on goal: keep the budget, change the ads */
    if (isDrop && cj.v !== 'raise') {
      const on = cj.r.d7 != null && cj.r.d7 >= AT;
      if (!on) { keepNew(`A new drop is never cut. It reads ${trend(cw, G)}. ${G.says}.`); continue; }
    }
    if (isCreator) { const r = creatorCall(c, sets, G, base); if (r) { calls.push(finish(r, G, input)); continue; } }

    if (type === 'CBO') {
      const cm = movedOf('campaign', c.id);
      const movedCall = () => push({ kind: 'none', moved: true, line: `Nothing to do today. The budget already changed today: ${movedSay(cm)}.`, why: `One budget move a day. Read it again tomorrow. ${trend(cw, G)}. ${G.says}.` });
      if (cm && cj.v === 'raise') { movedCall(); continue; }
      if (cj.v === 'raise') { const to = stepTo(budget, 1, G.minStep); push(raiseOf([W('campaign', c.id, c.name, budget, to, noteOf(cj, cw, G))], cj, cw, G, `Raise ${usd(budget)} to ${usd(to)} a day`)); continue; }
      if (cj.v === 'miss' && isNew) { keepNew(`${newWord} is never cut. It reads ${trend(cw, G)}. ${G.says}.`); continue; }
      if (cj.v === 'miss') {
        const judged = sets.map(s => ({ s, j: judge(s, G) })).filter(x => x.j.v !== 'thin');
        const missing = judged.filter(x => x.j.v === 'miss'), carrying = judged.filter(x => x.j.v !== 'miss');
        if (PROSPECTING.test(c.name || '') || (sets.length > 0 && sets.every(s => PROSPECTING.test(s.name || '')))) { push({ kind: 'fix', line: `Keep ${usd(budget)}. It needs new ads.`, why: `A New people budget is never cut for a weak read: ${trend(cw, G)}. ${G.says}.` }); continue; }
        if (missing.length && carrying.length) {
          const worst = missing.sort((a, b) => (b.s.d7.spend || 0) - (a.s.d7.spend || 0))[0].s;
          const wj = missing.find(x => x.s === worst).j;
          push({ kind: 'off', line: `Turn off ${worst.name}. The other ${plural(carrying.length, 'ad set')} carry it.`, why: `${worst.name}: ${trend(worst, G)}. ${G.says}.`, writes: [OFF('adset', worst.id, worst.name, null, noteOf(wj, worst, G))] }); continue;
        }
        const to = stepTo(budget, -1, G.minStep);
        if (first1(cw) && !(to < budget)) { push({ kind: 'fix', line: `Keep ${usd(budget)}. It needs new ads.`, why: `It misses on 3 and 7 days, and a 20% cut on ${usd(budget)} is too small to matter: ${trend(cw, G)}. ${G.says}.` }); continue; }
        if (first1(cw) && to < budget && cm) { movedCall(); continue; }
        if (first1(cw) && to < budget) { push({ kind: 'cut', line: `Cut ${usd(budget)} to ${usd(to)} a day`, why: `Over 1.5x the goal cost on 3 and 7 days, and first click is weak too: ${trend(cw, G)}. ${G.says}.`, writes: [W('campaign', c.id, c.name, budget, to, noteOf(cj, cw, G))] }); continue; }
        push({ kind: 'none', your_call: true, line: 'Your call. It misses on last click, but first click credit is holding.', why: `${trend(cw, G)}. First click sales in 7 days: ${Math.round((cw.d7.first || 0) * 10) / 10}. ${G.says}.` }); continue;
      }
      push(quiet(cj, cw, G, sets.length)); continue;
    }

    /* ABO: each ad set holds its own budget; one call for the campaign */
    const J = sets.filter(s => num(s.budget) > 0).map(s => ({ s, j: judge(s, G, { ageDays: ageOf(s.first_day || first, today) }) }));
    const upsAll = J.filter(x => x.j.v === 'raise').map(x => ({ ...x, to: stepTo(+x.s.budget, 1, G.minStep) }));
    const downsAll = J.filter(x => !isNew && x.j.v === 'miss' && !PROSPECTING.test(x.s.name || '') && first1(x.s)).map(x => ({ ...x, to: stepTo(+x.s.budget, -1, G.minStep) })).filter(x => x.to < +x.s.budget && x.to > 0);
    /* ad sets whose budget already moved today sit this one out */
    const heldToday = [...upsAll, ...downsAll].filter(x => movedOf('adset', x.s.id));
    const ups = upsAll.filter(x => !heldToday.includes(x)), downs = downsAll.filter(x => !heldToday.includes(x));
    const heldSay = heldToday.length ? ` Left alone, already changed today: ${heldToday.map(x => `${x.s.name} ${movedSay(movedOf('adset', x.s.id))}`).join(', ')}.` : '';
    const wUp = ups.map(x => W('adset', x.s.id, x.s.name, +x.s.budget, x.to, noteOf(x.j, x.s, G))), wDown = downs.map(x => W('adset', x.s.id, x.s.name, +x.s.budget, x.to, noteOf(x.j, x.s, G)));
    const tot = (ws, k) => ws.reduce((t, w) => t + w[k], 0);
    if (wUp.length && wDown.length) {
      const moved = tot(wDown, 'from') - tot(wDown, 'to');
      push({ kind: 'move', basis: ups.some(x => x.j.basis === 'recent') ? 'recent' : 'steady', line: `Move ${usd(moved)} a day from ${downs.map(x => x.s.name).join(', ')} to ${ups.map(x => x.s.name).join(', ')}`,
        why: `${ups.map(x => `${x.s.name}: ${trend(x.s, G)}`).join('. ')}. ${downs.map(x => `${x.s.name}: ${trend(x.s, G)}`).join('. ')}. ${G.says}.${heldSay}`, writes: [...wUp, ...wDown] }); continue;
    }
    if (wUp.length) {
      const basis = ups.every(x => x.j.basis === 'steady') ? 'steady' : 'recent';
      const one = wUp.length === 1, top = ups.map(x => x.s).filter(s => s.top_share >= 0.8)[0];
      push({ ...raiseOf(wUp, { basis }, null, G, one ? `Raise ${ups[0].s.name} ${usd(wUp[0].from)} to ${usd(wUp[0].to)} a day` : `Raise ${plural(wUp.length, 'ad set')} 20%: ${usd(tot(wUp, 'from'))} to ${usd(tot(wUp, 'to'))} a day`),
        why: `${ups.map(x => `${x.s.name}: ${trend(x.s, G)}`).join('. ')}. ${G.says}.${heldSay}`, risk: top ? `One ad takes ${Math.round(top.top_share * 100)}% of ${top.name}'s spend.` : null, yes_label: one ? 'Yes' : wUp.length === 2 ? 'Yes, both' : `Yes, all ${wUp.length}` }); continue;
    }
    if (wDown.length) { push({ kind: 'cut', line: wDown.length === 1 ? `Cut ${downs[0].s.name} ${usd(wDown[0].from)} to ${usd(wDown[0].to)} a day` : `Cut ${plural(wDown.length, 'ad set')}: ${usd(tot(wDown, 'from'))} to ${usd(tot(wDown, 'to'))} a day`,
      why: `Over 1.5x the goal cost on 3 and 7 days, first click weak too. ${downs.map(x => `${x.s.name}: ${trend(x.s, G)}`).join('. ')}. ${G.says}.${heldSay}`, writes: wDown }); continue; }
    if (heldToday.length) { push({ kind: 'none', moved: true, line: `Nothing to do today. ${heldToday.length === 1 ? `${heldToday[0].s.name} already changed today: ${movedSay(movedOf('adset', heldToday[0].s.id))}` : `${plural(heldToday.length, 'budget')} already changed today`}.`,
      why: `One budget move a day. Read ${heldToday.length === 1 ? 'it' : 'them'} again tomorrow. ${heldToday.map(x => `${x.s.name} ${movedSay(movedOf('adset', x.s.id))}: ${trend(x.s, G)}`).join('. ')}. ${G.says}.` }); continue; }
    const needAds = J.filter(x => x.j.v === 'miss');
    if (needAds.length && isNew) { keepNew(`${newWord} is never cut. ${needAds.map(x => `${x.s.name}: ${trend(x.s, G)}`).join('. ')}. ${G.says}.`); continue; }
    if (needAds.length) { push({ kind: 'fix', line: `Keep the budgets. ${needAds.map(x => x.s.name).join(', ')} ${needAds.length === 1 ? 'needs' : 'need'} new ads.`, why: `${needAds.map(x => `${x.s.name}: ${trend(x.s, G)}`).join('. ')}. ${G.says}.` }); continue; }
    push(quiet(J.length && J.every(x => x.j.v === 'thin') ? { ...cj, v: 'thin' } : cj, cw, G, sets.length));
  }
  /* order of a check-in: raise, fix, cut */
  const rank = { raise: 0, move: 0, fix: 1, restructure: 2, cut: 3, off: 3, none: 5 };
  calls.sort((a, b) => (rank[a.kind] - rank[b.kind]) || (a.kind === 'none' ? (a.your_call ? 0 : 1) - (b.your_call ? 0 : 1) : 0) || ((b.reads.d7 && b.reads.d7.spend) || 0) - ((a.reads.d7 && a.reads.d7.spend) || 0));
  return { goal: G, mer, calls, covered, notes };
}
/* first click is weak too (or was not read): the cut side needs it */
const first1 = x => { const w = x.d7; if (!w || w.first == null) return true; return !(w.first > (w.sales || 0) * 1.3 && w.first >= MIN_SALES); };
function raiseOf(writes, j, cw, G, line) {
  return { kind: 'raise', basis: j.basis, line, writes, why: cw ? `${j.basis === 'recent' ? 'Getting better each window' : 'On goal on 3 and 7 days'}: ${trend(cw, G)}. ${G.says}.` : '' };
}
function quiet(cj, cw, G, nSets) {
  if (cj.v === 'thin') return { kind: 'none', thin: true, line: 'Nothing to do. Too little spend to judge yet.', why: `${trend(cw, G)}. ${G.says}.` };
  if (cj.r.d7 != null && cj.r.d7 >= AT && cj.r.d3 != null && cj.r.d3 < AT) return { kind: 'none', line: 'Nothing to do. On goal on 7 days, softer on the last 3.', why: `${trend(cw, G)}. ${G.says}.` };
  if (cj.v === 'ok' && cj.r.d7 != null && cj.r.d7 >= AT) return { kind: 'none', line: `Nothing to do. ${nSets > 1 ? `The ${nSets} ad sets together are` : 'It is'} on goal.`, why: `${trend(cw, G)}. ${G.says}.` };
  return { kind: 'none', line: 'Nothing to do. Off goal, but not by enough on both 3 and 7 days to move money.', why: `${trend(cw, G)}. ${G.says}.` };
}
/** Creator campaign: one reset call when any set sits under its floor or should come off. null = judge it like any
 *  other ABO campaign (every set already at its floor). */
function creatorCall(c, sets, G, base) {
  const F = G.floors || FLOORS, writes = [], notes = [], left = [];
  const withBudget = sets.filter(s => num(s.budget) > 0);
  if (!withBudget.some(s => +s.budget < (POOL_NAME.test(s.name || '') ? F.pool : F.creator))) return null;
  for (const s of withBudget) {
    const b = +s.budget, pool = POOL_NAME.test(s.name || '');
    if (pool) { if (b < F.pool) { writes.push(W('adset', s.id, s.name, b, F.pool, 'Takes the pool to its floor')); notes.push(`${s.name} ${usd(b)} to ${usd(F.pool)}`); } continue; }
    const is14 = !!(s.d14 && s.d14.spend > 0), long = is14 ? s.d14 : s.d7, rl = ratioOf(long, G), r7 = ratioOf(s.d7, G);
    const sales = (long && long.sales) || 0, days = is14 ? '14 days' : '7 days';
    /* too little spend to say anything yet: leave it where it is */
    if (thinOf(long, G)) { left.push(s.name); continue; }
    /* it holds its floor when the long read is on goal with 2+ sales and the last 7 days are not a clear miss */
    const miss7 = r7 != null && r7 < MISS && !thinOf(s.d7, G);
    const holds = sales >= 2 && rl != null && rl >= AT && !miss7;
    if (holds) { if (b < F.creator) { writes.push(W('adset', s.id, s.name, b, F.creator, `Holds its floor: ${cpaSay(long, G, days)}`)); notes.push(`${s.name} ${usd(b)} to ${usd(F.creator)}`); } continue; }
    const failed = rl != null && rl < AT ? `${say(long, G)} in ${days} on ${usd(Math.round(long.spend))}` : `${say(s.d7, G)} in 7 days on ${usd(Math.round((s.d7 && s.d7.spend) || 0))}`;
    if (b > F.creator && sales > 0) {
      /* over its floor: back to the floor only on a clear miss; a near miss keeps its budget */
      const clear = (rl != null && rl < MISS) || miss7;
      if (clear) { writes.push(W('adset', s.id, s.name, b, F.creator, `This one is a cut: ${cpaSay(rl != null && rl < MISS ? long : s.d7, G, rl != null && rl < MISS ? days : '7 days')}`)); notes.push(`${s.name} ${usd(b)} to ${usd(F.creator)} (this one is a cut: ${failed})`); }
      continue;
    }
    const offOn = sales > 0 && !(rl != null && rl < AT) ? [s.d7, '7 days'] : [long, days];   // the read that failed, never the one that held
    writes.push({ ...OFF('adset', s.id, s.name, b, `${cpaSay(offOn[0], G, offOn[1])}. Its ads go back into the pool`), ...(G.creatorOffs === 'suggest' ? { suggest: true } : {}) }); notes.push(`${s.name} off (${sales > 0 ? failed : `${usd(Math.round((long && long.spend) || 0))} with no sale`}); its ads go back into the pool`);
  }
  if (!writes.length) return null;
  const from = withBudget.reduce((t, s) => t + +s.budget, 0);
  /* the headline dollars are what the Yes does: a suggested off is not in them */
  const to = withBudget.reduce((t, s) => { const w = writes.find(x => x.object === String(s.id) && !x.suggest); return t + (w ? w.to : +s.budget); }, 0);
  /* a brand whose creator offs wait on the creator review: each off is a suggestion with its own Yes, never in "Yes, all" */
  const sug = writes.filter(w => w.suggest).length, real = writes.length - sug;
  return { ...base, kind: 'restructure', line: `${real ? `Reset ${plural(real, 'small ad set')}: ${usd(from)} to ${usd(to)} a day` : `Creator ad sets stay at ${usd(from)} a day`}${sug ? `. ${sug === 1 ? 'The off is a suggestion' : `The ${sug} offs are suggestions`} waiting on the creator review` : ''}`,
    why: `The pool holds ${usd(F.pool)} a day and a creator's own ad set ${usd(F.creator)}. ${notes.join('. ')}.${left.length ? ` Left alone, too little spend to judge: ${left.join(', ')}.` : ''}${sug ? ' Turning a creator off waits on the creator review, so each off is its own Yes.' : ''} ${G.says}.`, writes,
    ...(sug ? { your_call: true } : {}), yes_label: real === 0 ? 'Your call' : real === 1 ? 'Yes' : `Yes, ${plural(real, 'change')}` };
}
/** The last pass on a call: holds, the floor note, the Yes, the afternoon. */
function finish(call, G, input) {
  const c = { ...call };
  const hasCut = c.writes.some(w => w.kind === 'pause' || (w.kind === 'budget' && w.to < w.from));
  if (G.handsOff && c.writes.length) { c.held = G.handsOff; c.writes = []; }
  else if (G.noCuts && hasCut && c.kind !== 'move' && (c.kind !== 'restructure' || c.writes.reduce((t, w) => t + (w.to - (w.from || 0)), 0) < 0)) { c.held = G.noCuts; c.writes = []; c.kind = 'fix'; c.why = `Held call: ${c.line}. ${c.why}`; c.line = `Keep ${usd(c.campaign.budget)}. It needs better ads, not a cut.`; }
  const raises = c.writes.some(w => w.kind === 'budget' && w.to > w.from);
  c.writes = c.writes.map(w => ({ ...w, spent_today: (input._spent && input._spent.get(`${w.level}:${w.object}`)) || 0 }));
  /* a cut under what it already spent today stops it for the night: that line waits for midnight (late), the rest can go */
  c.writes = c.writes.map(w => (w.kind === 'budget' && w.to < w.from && w.spent_today > w.to ? { ...w, late: true } : w));
  const late = c.writes.find(w => w.late);
  if (raises && c.kind === 'restructure') { /* floors, not a scale call: the MER note does not apply */ }
  else if (raises && c.mer && c.mer.under) { c.your_call = true; c.why = `${c.why} ${c.mer.text} Under the floor is your call, not a block.`.trim(); }
  else if (raises && c.mer) c.why = `${c.why} ${c.mer.text}`.trim();
  if (c.writes.length && !c.writes.some(w => w.kind === 'pause') && c.writes.every(w => Math.abs(w.to - w.from) < (G.minStep || MIN_STEP))) { c.writes = []; c.kind = 'none'; c.your_call = false; c.line = 'Nothing to do. The move would be too small to matter.'; }
  c.yes = c.writes.length > 0;
  if (late) { c.yes = c.writes.some(w => !w.late && !w.suggest); c.wait = `${late.name} already spent ${usd(late.spent_today)} today, more than the new ${usd(late.to)}. Make this cut at midnight so it does not stop for the night.`; }
  c.yes_label = c.yes ? (c.yes_label || (c.writes.length === 1 ? 'Yes' : `Yes, ${plural(c.writes.length, 'change')}`)) : (c.link ? c.link.label : c.kind === 'none' && !c.your_call ? null : 'Got it');
  if (c.yes && input.half === 'pm' && raises && c.kind !== 'restructure') { c.wait = 'Raises happen at the morning check-in.'; }
  c.line = noDash(c.line); c.why = noDash(c.why); if (c.risk) c.risk = noDash(c.risk);
  return c;
}

/** The afternoon visit: raises wait for the morning (each raise line is marked wait), cuts, offs and resets can still go.
 *  Pure: returns new calls. */
export function afternoon(calls) {
  return (calls || []).map(c => {
    if (!c.writes.length || c.kind === 'restructure' || !c.writes.some(w => w.kind === 'budget' && w.to > w.from)) return c;
    const writes = c.writes.map(w => (w.kind === 'budget' && w.to > w.from ? { ...w, wait: true } : w));
    return { ...c, writes, yes: writes.some(w => !w.wait && !w.late && !w.suggest), wait: c.wait && !/morning/.test(c.wait) ? `${c.wait} Raises happen at the morning check-in.` : 'Raises happen at the morning check-in.' };
  });
}

/* ---------- the old shapes, fed by the engine ---------- */
/** The check-in page's budget moves (its shape until the page is rebuilt), one per write. Pure. */
export function movesFrom(calls, { half = 'am' } = {}) {
  const out = [];
  for (const c of calls || []) {
    const d7 = c.reads && c.reads.d7, y = c.reads && c.reads.y;
    const stats = { type: c.campaign.type, campaign: c.campaign.name, spend7: d7 ? d7.spend : 0, sales7: d7 ? d7.sales : 0, spendY: y ? y.spend : 0, salesY: y ? y.sales : 0, spentToday: 0, call: c.id, call_kind: c.kind };
    const held = !c.yes && c.wait ? c.wait : null;
    const why = `${c.line}. ${c.why}`.replace(/\.\./g, '.').slice(0, 400);
    for (const w of c.writes) {
      if (w.kind !== 'budget') { out.push({ id: `off:${w.level}:${w.object}`, level: w.level, object: w.object, name: w.name, ...stats, kind: 'hold', from: w.from || 0, to: w.from || 0, pct: 0, yes: false, why: `Turn ${w.name} off. ${why}`.slice(0, 400) }); continue; }
      const up = w.to > w.from, wait = up && half === 'pm' && c.kind !== 'restructure';
      out.push({ id: `budget:${w.level}:${w.object}`, level: w.level, object: w.object, name: w.name, ...stats, spentToday: w.spent_today || 0, kind: up ? 'raise' : 'cut', from: w.from, to: w.to, pct: Math.abs(w.to - w.from) / w.from,
        yes: !wait && !held, ...(wait ? { wait: 'Raises happen at the morning check-in.' } : held ? { wait: held } : {}), ...(w.big ? { big: true } : {}), ...(c.your_call ? { your_call: true } : {}), why });
    }
    if (!c.writes.length && (c.kind === 'fix' || c.your_call || c.held)) out.push({ id: `budget:campaign:${c.campaign.id}`, level: 'campaign', object: c.campaign.id, name: c.campaign.name, ...stats, kind: 'hold',
      from: c.campaign.budget, to: c.campaign.budget, pct: 0, yes: false, why: `${why}${c.held ? ` ${c.held}` : ''}`.slice(0, 400) });
  }
  return out;
}
/** Buyer list rows the engine already speaks for leave the list: a budget or on / off row on a campaign or ad set
 *  inside a campaign the engine judged. Ad rows stay, unless the engine turns their ad set off, and one object keeps
 *  one row (the first). -> { rows, dropped: [{ key, why }] }. Pure. */
export function reconcileRows(rows, engine) {
  const cov = engine && engine.covered ? { c: new Set(engine.covered.campaigns), s: new Set(engine.covered.adsets) } : null;
  const offSets = new Set(((engine && engine.calls) || []).flatMap(c => c.writes.filter(w => w.kind === 'pause' && w.level === 'adset').map(w => w.object)));
  const seen = new Set(), out = [], dropped = [];
  const CALLS = new Set(['scale', 'cut', 'trim', 'mixed', 'ai']);
  const AI_CALLS = new Set(['budget', 'cut', 'scale']);
  for (const r of rows || []) {
    const drop = why => dropped.push({ key: r.key, name: r.name, action: r.action, why, row: r });
    if (!cov || !CALLS.has(r.kind)) { out.push(r); continue; }
    /* a morning-read row that is not a budget or on / off call (tracking, relaunch, leads, other) is not the engine's */
    if (r.kind === 'ai' && !AI_CALLS.has(r.ai_type) && !['pause', 'resume', 'budget'].includes(r.do)) { out.push(r); continue; }
    const obj = String(r.object || ''), set = String(r.adset_id || ''), camp = String(r.campaign_id || '');
    const lvl = r.level || (r.ad_id ? 'ad' : 'adset');
    if (lvl !== 'ad' && (cov.s.has(obj) || cov.c.has(obj) || cov.s.has(set) || cov.c.has(camp))) { drop('The check-in makes this call (one engine).'); continue; }
    if (lvl === 'ad' && offSets.has(set)) { drop('Its ad set is already being turned off.'); continue; }
    const k = `${lvl}:${obj}`;
    if (seen.has(k)) { drop('A second row on the same thing.'); continue; }
    seen.add(k); out.push(r);
  }
  return { rows: out, dropped };
}
