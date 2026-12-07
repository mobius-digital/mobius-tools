/* Creative > What works: the pure parts (no DOM, no network), so tests/whatworks.mjs proves them.
     goalState(ad, goals)        'meeting' | 'under' | 'early' | null (a lead ad, or no goal at all)
     stateSplit(ads, goals)      spend by goal state, shares summing to 1 and whole percents summing to 100
     freshShare(ads)             share of spend on ads under 14 days old
     tileModel(list, goals)      the four tiles' numbers; null (a dash on screen) when nothing spent; an error stays an error
     fadeRead(days), fadeState() last 7 days vs the 7 before: CTR and frequency; fewer than 14 days is never fading
     fadingPick(ads)             the 12 biggest ads aged 8 days or more, one ad-days read each
     groupRows(rows)             a by_* rollup as rows with share of spend and share of sales, Untagged last
     sourceLine(model, brand)    who counts what, in words, with the logo for the results
   Lead ads buy leads, not sales: they stay out of the goal state, as the worker leaves them out of its rollups. */

import { modelOf, modelLabel, pixelModel } from '../../../sources.js';

const ok = v => v != null && v !== '' && isFinite(+v);
const sum = (list, f) => list.reduce((t, x) => t + (ok(f(x)) ? +f(x) : 0), 0);

export const STATES = [
  { id: 'meeting', label: 'Meeting goal', tone: 'good' },
  { id: 'under', label: 'Under goal', tone: 'bad' },
  { id: 'early', label: 'Too early', tone: 'quiet' },
];
export const STATE_LABEL = { meeting: 'Meeting goal', under: 'Under goal', early: 'Too early', fading: 'Fading', close: 'Close to fading' };
export const FRESH_DAYS = 14;
export const FADE_MIN_AGE = 8;
export const FADE_MAX = 12;
export const SMALL_SAMPLE = 30;
export const DASH = '-';

/** The goals the page judges by, from goalFor answers (either may be null; null = the read failed).
    { measure: 'cpa'|'roas'|null, cpa, roas, cpaName, roasName, floor, notLoaded }
    measure: the brand's goal_metric from the rules ('ncpa' judges as cost per sale), falling back to whichever goal
    exists. floor: the spend an ad needs before it is judged, 2x the goal cost per sale; with no cost goal, 2x
    (AOV / goal ROAS) when an AOV is known; else null (then only the 3 day rule makes an ad too early). */
export function goalsOf(cpaGoal, roasGoal, { metric = null, aov = null, failed = false } = {}) {
  const v = g => (g && ok(g.value) && +g.value > 0 ? +g.value : null);
  const notLoaded = !!failed || !cpaGoal || !roasGoal || !!(cpaGoal && cpaGoal.notLoaded) || !!(roasGoal && roasGoal.notLoaded);
  const cpa = v(cpaGoal), roas = v(roasGoal);
  const want = metric === 'roas' ? 'roas' : metric ? 'cpa' : null;
  const measure = want === 'roas' ? (roas != null ? 'roas' : cpa != null ? 'cpa' : null) : want === 'cpa' ? (cpa != null ? 'cpa' : roas != null ? 'roas' : null) : cpa != null ? 'cpa' : roas != null ? 'roas' : null;
  const cost = cpa != null ? cpa : roas != null && ok(aov) && +aov > 0 ? +aov / roas : null;
  return { measure, cpa, roas, cpaName: (cpaGoal && cpaGoal.name) || null, roasName: (roasGoal && roasGoal.name) || null, floor: cost != null ? 2 * cost : null, notLoaded: notLoaded && cpa == null && roas == null };
}
export const hasGoal = g => !!g && !!g.measure;
/** The goal an ad card colors by: the same measure the state chips judge by. */
export const cardGoal = g => (!hasGoal(g) ? null : { measure: g.measure, value: g.measure === 'roas' ? g.roas : g.cpa });
/** The goal's words: 'Goal CPA $35' (the judging one first). */
export const goalWords = g => (!hasGoal(g) ? null : g.measure === 'roas' ? g.roasName : g.cpaName);

/** One ad against the goal, by the brand's goal measure. Too early: under 3 days live, or under the spend floor.
    Meeting: on the goal measure (cost per sale at or under, or ROAS at or over). ROAS at or over the goal ROAS is
    never under goal, whatever the measure. Everything else old enough is under goal. Lead ads have no state. */
export function goalState(ad, goals) {
  if (!ad || ad.obj === 'leads' || !hasGoal(goals)) return null;
  const spend = ok(ad.spend) ? +ad.spend : 0;
  if (ok(ad.age) && +ad.age < 3) return 'early';
  if (ok(goals.floor) && spend < goals.floor) return 'early';
  if (ok(goals.roas) && ok(ad.roas) && +ad.roas >= goals.roas) return 'meeting';
  if (goals.measure === 'cpa' && ok(goals.cpa) && ok(ad.cpa) && +ad.cpa <= goals.cpa) return 'meeting';
  /* no spend floor: an ad with no sale yet cannot be told from one that has not spent enough */
  if (!ok(goals.floor) && !(ok(ad.purchases) && +ad.purchases > 0)) return 'early';
  return 'under';
}

/** Is the ad off in Meta now? Only a known status counts: no status = we do not know, so no mark. */
export const isOff = a => !!a && !!a.status && String(a.status).toUpperCase() !== 'ACTIVE';

/** The ad call rules' bar for a winner: 3 or more sales on goal (audit 2026-12-06: a 11.62x on $104 was "Best ad"). */
export const BEST_MIN_SALES = 3;

/** The best ad: meeting the goal (so past 3 days and 2x goal CPA spent), with BEST_MIN_SALES+ sales, and spend at or
    over the floor (2x the goal cost per sale; with no cost known, 2x the goal measure read as dollars cannot be made,
    so the sales bar carries it). The most sales wins; a tie goes to the better goal measure, then the bigger spend.
    -> the ad, or null when nothing has earned it. */
export function bestAd(ads, goals) {
  if (!hasGoal(goals)) return null;
  const pool = (ads || []).filter(a => goalState(a, goals) === 'meeting' && ok(a.purchases) && +a.purchases >= BEST_MIN_SALES
    && (!ok(goals.floor) || (ok(a.spend) && +a.spend >= goals.floor)));
  if (!pool.length) return null;
  const by = goals.measure === 'roas' ? (x, y) => (+y.roas || 0) - (+x.roas || 0) : (x, y) => (+x.cpa || 9e9) - (+y.cpa || 9e9);
  return pool.slice().sort((x, y) => (+y.purchases - +x.purchases) || by(x, y) || ((+y.spend || 0) - (+x.spend || 0)))[0];
}

/** The wall's buckets, one per ad, so they add up to the total: meeting / under / early by goal, and 'other' for ads
    with no goal state (lead ads, or no goal set). Fatigued is a watch mark on top, never its own bucket.
    -> { total, meeting, under, early, other } */
export function wallCounts(ads, goals) {
  const c = { total: 0, meeting: 0, under: 0, early: 0, other: 0 };
  for (const a of ads || []) { c.total += 1; const s = goalState(a, goals); c[s && s in c ? s : 'other'] += 1; }
  return c;
}

/** Whole percents that add up to 100 (largest remainder). shares: numbers summing to 1. */
export function wholePercents(shares) {
  const raw = shares.map(s => (ok(s) ? +s * 100 : 0));
  const base = raw.map(Math.floor);
  let left = Math.round(raw.reduce((a, b) => a + b, 0)) - base.reduce((a, b) => a + b, 0);
  const order = raw.map((v, i) => [v - Math.floor(v), i]).sort((a, b) => b[0] - a[0]);
  for (const [, i] of order) { if (left <= 0) break; base[i] += 1; left -= 1; }
  return base;
}

/** Spend by goal state over the ads that have one. -> { total, parts: [{ id, label, spend, n, share, pct }] } */
export function stateSplit(ads, goals) {
  const judged = (ads || []).map(a => ({ a, s: goalState(a, goals) })).filter(x => x.s);
  const total = sum(judged, x => x.a.spend);
  const parts = STATES.map(st => {
    const mine = judged.filter(x => x.s === st.id);
    const spend = sum(mine, x => x.a.spend);
    return { id: st.id, label: st.label, tone: st.tone, spend, n: mine.length, share: total > 0 ? spend / total : null };
  });
  const pcts = total > 0 ? wholePercents(parts.map(p => p.share)) : parts.map(() => null);
  parts.forEach((p, i) => { p.pct = pcts[i]; });
  return { total, parts };
}

/** Share of spend on ads under 14 days old (ads with no age count as not new). */
export function freshShare(ads) {
  const total = sum(ads || [], a => a.spend);
  if (!(total > 0)) return null;
  return sum((ads || []).filter(a => ok(a.age) && +a.age < FRESH_DAYS), a => a.spend) / total;
}

/** The four tiles. list: the read ({ state, ads }). A failed read is an error, never "no ads"; no spend is a dash. */
export function tileModel(list, goals) {
  if (!list || list.state === 'error') return { state: 'error', note: (list && list.stateNote) || 'Could not read the ads' };
  const ads = (list.ads || []).filter(a => ok(a.spend) && +a.spend > 0);
  if (!ads.length) return { state: 'empty', count: null, meeting: null, split: null, fresh: null };
  const split = hasGoal(goals) ? stateSplit(ads, goals) : null;
  const meeting = split && split.total > 0 ? split.parts[0].share : null;
  return { state: 'ok', count: ads.length, capped: (list.ads || []).length >= AD_CAP, meeting, split, fresh: freshShare(ads), noGoal: !hasGoal(goals), notLoaded: !hasGoal(goals) && !!(goals && goals.notLoaded) };
}
/** The worker sends the 400 biggest ads at most: at the cap the count reads "400+". */
export const AD_CAP = 400;
export const countText = (n, capped) => (n == null ? DASH : capped ? AD_CAP + '+' : String(n));
/** The headline share of spend meeting goal: the same whole percent the key prints. */
export const meetingText = split => (split && split.total > 0 && split.parts[0].pct != null ? split.parts[0].pct + '%' : DASH);
/** "Spend on ads under 14 days old" on the worker's basis (the ad's age on each day of spend), the same as the
    12 week line: the last week of weeks[]. null when the worker sent no weeks. */
export function freshNow(weeks) {
  const w = (weeks || []).slice(-1)[0];
  return w && ok(w.fresh_share) ? +w.fresh_share : null;
}

/* ---------- fading ---------- */
const mean = list => { const v = list.filter(ok).map(Number); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
const shift = (iso, n) => { const t = new Date(iso + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
/** Rows needed in each half for a read. */
export const FADE_HALF_MIN = 3;
/** Frequency must rise at least this much to count as up. */
export const FREQ_UP = 0.03;
/** The 14 days ending at `to`: the last 7 (to-6..to) vs the 7 before (to-13..to-7), from day rows
    ({ date, clicks, impressions, reach, ctr, frequency }). Only rows inside those 14 days count. null (too few days)
    unless each half has FADE_HALF_MIN rows and the newest row is no more than 2 days before `to`.
    CTR = clicks over impressions per half; frequency = impressions over reach per half (the mean of the daily
    frequency only when reach is missing). */
export function fadeRead(days = [], to) {
  const all = (days || []).filter(x => x && x.date).slice().sort((a, b) => (a.date < b.date ? -1 : 1));
  const end = to || (all.length ? all[all.length - 1].date : null);
  if (!end) return null;
  const mid = shift(end, -6), start = shift(end, -13);
  const d = all.filter(x => x.date >= start && x.date <= end);
  const last = d.filter(x => x.date >= mid), prev = d.filter(x => x.date < mid);
  if (last.length < FADE_HALF_MIN || prev.length < FADE_HALF_MIN) return null;
  if (last[last.length - 1].date < shift(end, -2)) return null;
  const ctrOf = list => { const c = sum(list, x => x.clicks), i = sum(list, x => x.impressions); return i > 0 ? c / i : mean(list.map(x => x.ctr)); };
  const fOf = list => { const i = sum(list, x => x.impressions), r = sum(list, x => x.reach); return r > 0 ? i / r : mean(list.map(x => x.frequency)); };
  const ch = (a, b) => (ok(a) && ok(b) && +b !== 0 ? +a / +b - 1 : null);
  const c0 = ctrOf(prev), c1 = ctrOf(last), f0 = fOf(prev), f1 = fOf(last);
  return { ctrBefore: c0, ctrAfter: c1, freqBefore: f0, freqAfter: f1, ctr: ch(c1, c0), frequency: ch(f1, f0), from: last[0].date, to: last[last.length - 1].date };
}
/** 'fading' = CTR down 20% or more and frequency up 3% or more; 'close' = CTR down 10 to 20% with frequency up;
    'steady'; 'few' = not enough days in the window (never fading). */
export function fadeState(f) {
  if (!f) return 'few';
  if (!ok(f.ctr) || !ok(f.frequency)) return 'steady';
  if (f.frequency >= FREQ_UP && f.ctr <= -0.2) return 'fading';
  if (f.frequency >= FREQ_UP && f.ctr <= -0.1) return 'close';
  return 'steady';
}
/** The ads worth a day read: aged 8 days or more, biggest spend first, 12 at most. */
export function fadingPick(ads, max = FADE_MAX) {
  return (ads || []).filter(a => ok(a.age) && +a.age >= FADE_MIN_AGE && ok(a.spend) && +a.spend > 0)
    .slice().sort((a, b) => b.spend - a.spend).slice(0, max);
}
/** The fading tile. Only ads whose days could be read count: a failed or too-short read is never "not fading".
    -> { n: fading count or null, checked, picked, share, meeting, note }
    note when n is null: 'No ad old enough to check' | 'Could not read the days' | 'Too few days to check'. */
export function fadingSummary(rows, ads, goals) {
  const list = rows || [];
  const readable = list.filter(r => !r.failed && r.state !== 'few');
  const fading = readable.filter(r => r.state === 'fading');
  const total = sum(ads || [], a => a.spend);
  const held = sum(fading, r => r.ad.spend);
  const out = { n: fading.length, checked: readable.length, picked: list.length, share: total > 0 ? held / total : null, meeting: fading.filter(r => goalState(r.ad, goals) === 'meeting').length, note: null };
  if (!readable.length) {
    out.n = null; out.share = null;
    out.note = !list.length ? 'No ad old enough to check' : list.some(r => r.failed) ? 'Could not read the days' : 'Too few days to check';
  }
  return out;
}

/** Last run's fading rows on this run's ad objects (by id), so they stay on screen until the new reads land. */
export function rebindFadeRows(rows, ads) {
  if (!Array.isArray(rows)) return null;
  const by = new Map((ads || []).map(a => [String(a.id), a]));
  return rows.filter(r => r && r.ad && by.has(String(r.ad.id))).map(r => ({ ...r, ad: by.get(String(r.ad.id)) }));
}
/** Put known thumbnails on ads that have none; keeps the map for the next redraw. -> how many were set */
export function applyThumbs(ads, map) {
  let n = 0;
  if (!map) return n;
  for (const a of ads || []) { const t = map.get(String(a.id)); if (t && !a.thumb) { a.thumb = t; n++; } }
  return n;
}

/** Run fn over items, n at a time. alive(): false stops starting new items (a newer run took over). -> results. */
export async function runLimited(items, n, fn, alive = () => true) {
  const out = new Array(items.length);
  let i = 0;
  const worker = async () => { while (i < items.length && alive()) { const k = i++; out[k] = await fn(items[k], k); } };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(n, items.length)) }, worker));
  return out;
}

/* ---------- group by ---------- */
export const GROUPS = [
  { id: 'ad', label: 'Ad' },
  { id: 'angle', label: 'Angle', rollup: 'by_angle', key: a => a.angle },
  { id: 'format', label: 'Format', rollup: 'by_format', key: a => a.format },
  { id: 'type', label: 'Type', rollup: 'by_type', key: a => a.mediaType },
];
export const groupOf = id => GROUPS.find(g => g.id === id) || GROUPS[0];
const TYPE = { video: 'Video', image: 'Image', carousel: 'Carousel' };
export const groupName = (g, key) => (g.id === 'type' ? TYPE[key] || key : key);
/** The ad's key in a group ('Untagged' when it has none). */
export const keyOf = (g, ad) => { const k = g.key ? g.key(ad) : null; return k == null || k === '' ? 'Untagged' : String(k); };

/** A by_* rollup as rows: spend share and sales share each summing to 1, Untagged last, small sample flagged. */
export function groupRows(rows = []) {
  const list = (rows || []).filter(r => r && ok(r.spend));
  const spend = sum(list, r => r.spend), sales = sum(list, r => r.purchases);
  const out = list.map(r => ({
    key: r.key == null || r.key === '' ? 'Untagged' : String(r.key), ads: r.ads || 0, spend: +r.spend, purchases: ok(r.purchases) ? +r.purchases : 0, revenue: ok(r.revenue) ? +r.revenue : null,
    roas: ok(r.roas) ? +r.roas : null, cpa: ok(r.cpa) ? +r.cpa : null,
    spendShare: spend > 0 ? +r.spend / spend : null, salesShare: sales > 0 ? (ok(r.purchases) ? +r.purchases : 0) / sales : null,
    small: !(ok(r.purchases) && +r.purchases >= SMALL_SAMPLE),
  }));
  const tagged = out.filter(r => r.key !== 'Untagged').sort((a, b) => b.spend - a.spend);
  return [...tagged, ...out.filter(r => r.key === 'Untagged')];
}

/* ---------- the wall ---------- */
export const SORTS = [
  { value: 'spend', label: 'Spend' }, { value: 'purchases', label: 'Sales' }, { value: 'roas', label: 'ROAS' },
  { value: 'cpa', label: 'CPA' }, { value: 'ctr', label: 'CTR' }, { value: 'age', label: 'Newest' },
];
/** Sort a copy: cost per sale and age low first, the rest high first; no value last. */
export function sortAds(ads, by = 'spend') {
  const low = by === 'cpa' || by === 'age';
  return (ads || []).slice().sort((a, b) => {
    const x = a[by], y = b[by];
    if (!ok(x) && !ok(y)) return (b.spend || 0) - (a.spend || 0);
    if (!ok(x)) return 1;
    if (!ok(y)) return -1;
    return low ? x - y : y - x;
  });
}
/** The wall's filter: goal state chips (any picked), fading ids, a group key. A group row counts sales ads only
    (the worker's rollups leave lead ads out), so a group filter leaves them out too. */
export function filterAds(ads, { states = [], fading = null, group = null, goals } = {}) {
  return (ads || []).filter(a => {
    if (group && (a.obj === 'leads' || keyOf(groupOf(group.by), a) !== group.key)) return false;
    if (!states.length) return true;
    return states.some(s => (s === 'fading' ? !!fading && fading.has(a.id) : goalState(a, goals) === s));
  });
}
/** Cards in the first three rows of a wall this wide (the min card width matches .adgrid). */
export function firstRows(width, { min = 200, gap = 12, rows = 3, phone = false } = {}) {
  const cols = phone ? 2 : Math.max(1, Math.floor(((+width || 0) + gap) / (min + gap)));
  return cols * rows;
}

/* ---------- source line ---------- */
const NAMED = { tw_pixel: 'last platform click', tw_first: 'first click' };
/** The model the read asks for: a brand with no Triple Whale reads the platform's own count. */
export function modelFor(modelId, brand) {
  const noTw = brand && Array.isArray(brand.connections) && !brand.connections.includes('triple_whale');
  return noTw ? 'platform' : modelOf(modelId).id;
}
/** -> { text, logo } */
export function sourceLine(modelId) {
  const m = modelOf(modelId);
  if (m.lc) return { text: 'Sales, ROAS and CPA: ' + m.label + '. Spend, CTR, hook and hold: Meta.', logo: 'app' };
  if (!pixelModel(m)) return { text: 'Sales, ROAS and CPA: ' + modelLabel('platform', 'meta') + '’s own count. Spend, CTR, hook and hold: Meta.', logo: 'meta' };
  return { text: 'Sales, ROAS and CPA: Triple Whale, ' + (NAMED[m.id] || m.label.toLowerCase()) + '. Spend, CTR, hook and hold: Meta.', logo: 'triple_whale' };
}

/* ---------- the two column charts ---------- */
/** "When ads tire here": cost per sale by age bucket; a bucket under 5 sales is a small sample. */
export function tireColumns(fatigue = []) {
  return (fatigue || []).map(b => ({ label: b.label, value: ok(b.cpa) ? +b.cpa : null, ads: b.ads || 0, spend: ok(b.spend) ? +b.spend : 0, orders: ok(b.orders) ? +b.orders : 0, small: !(ok(b.orders) && +b.orders >= 5) }));
}
/** The first bucket (with enough sales) whose cost per sale crosses the goal, or null. */
export function crossesAt(cols, goalCpa) {
  if (!ok(goalCpa)) return null;
  const c = (cols || []).find(x => !x.small && ok(x.value) && x.value > goalCpa);
  return c ? c.label : null;
}
/** "New ads by week": the last 12 weeks, launched ads and the share of spend on new ads. */
export function weekColumns(weeks = []) {
  return (weeks || []).slice(-12).map(w => ({ date: w.week, launched: ok(w.launched) ? +w.launched : 0, fresh: ok(w.fresh_share) ? +w.fresh_share : null }));
}
