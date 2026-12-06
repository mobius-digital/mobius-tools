/* Sale day, sample world only: Northlake Golf's five day sale with its plan, today's live hours, the day's numbers,
   channels, changes and ads, in the shapes reads.js hands the page in real mode (metrics.js Metrics, dayHours, the
   /api/season/war answer). Every name and number is invented. Dates follow today, so the sale is always on day 3 of
   5; variant 'after' is the same sale ended yesterday (the recap).
     sampleWar({ variant, tz, now })               the /api/season/war answer (plan, mode, live.hours, live.day)
     sampleBundle({ brand, day, variant, team, now })   everything the page draws for one day */

import { localDate, addDays } from '../../window.js';
import { src } from '../../sources.js';
import { hourIn, checkInToday } from './model.js';

const r2 = n => Math.round(n * 100) / 100;
const AOV = 92;
/* the share of a sale day's sales in each hour (evening heavy), and of its spend */
const W = [2, 1.5, 1, 1, 1, 1.5, 2.5, 3.5, 4.5, 5, 5.5, 5.5, 5.5, 5.5, 5.5, 5.5, 5.5, 6, 6.5, 7, 7, 6, 4.5, 3];
const WS = [3, 2.5, 2, 2, 2, 2.5, 3, 4, 4.5, 5, 5, 5, 5, 5, 5, 5, 5, 5.5, 6, 6, 6, 5, 4, 3.5];
const norm = a => { const t = a.reduce((x, y) => x + y, 0); return a.map(v => v / t); };
const SHARE = norm(W), SSHARE = norm(WS);
/* five day goals (sum $120,000) and spend plans; how each day turned out against its goal */
const GOALS = [22000, 26000, 30000, 24000, 18000], SPEND = [6800, 7800, 9000, 7400, 5600];
const HIT = [1.06, 0.93, 1.03, 0.97, 1.04], SPENT = [0.98, 1.03, 0.97, 0.99, 1.01];
/* the hour ripple, so bars are not a smooth curve */
const RIP = [1.04, 0.92, 1.1, 0.96, 1.02, 0.9, 1.12, 0.97, 1.05, 0.94, 1.08, 0.99, 1.03, 0.95, 1.1, 0.98, 1.06, 0.93, 1.04, 1.01, 0.96, 1.07, 0.95, 1.02];

function saleOf(variant, today) {
  return variant === 'after' ? { start: addDays(today, -5), end: addDays(today, -1), set: 1 } : { start: addDays(today, -2), end: addDays(today, 2), set: 1 };
}
const minutesIn = (now, tz) => { const h = hourIn(now, tz); const m = +new Intl.DateTimeFormat('en-US', { timeZone: tz, minute: '2-digit' }).format(new Date(now)); return h * 60 + m; };

/** One day's hours. through: the last hour reached (today), 23 on a closed day. */
function hoursFor(i, through) {
  const sales = GOALS[i] * HIT[i], spend = SPEND[i] * SPENT[i];
  const out = [];
  for (let h = 0; h <= through; h++) {
    const s = r2(sales * SHARE[h] * RIP[h]), p = r2(spend * SSHARE[h] * (2 - RIP[(h + 5) % 24]) * 0.995);
    out.push({ hour: h, sales: s, spend: p, orders: Math.max(0, Math.round(s / AOV)) });
  }
  return out;
}
const sumK = (a, k) => r2(a.reduce((t, x) => t + (+x[k] || 0), 0));

/** The war answer for Northlake Golf. */
export function sampleWar({ variant = 'live', tz = 'America/Chicago', now = Date.now() } = {}) {
  const today = localDate(tz, now);
  const sale = saleOf(variant, today);
  const plan = GOALS.map((g, i) => ({ date: addDays(sale.start, i), revenue: g, spend: SPEND[i], share: g / 120000 }));
  const out = {
    act_id: 'brand_northlake_golf', name: 'Northlake Golf', currency: 'USD', tz, today, mode: variant === 'after' ? 'after' : 'live', sale,
    goals_list: [{ metric: 'mer', target: 2.6 }, { metric: 'revenue', target: 120000 }], goals_saved: true,
    ladder: { be: 2.0, hold: 2.3, target: 2.6 }, budget: { total: 36600, channels: [] }, plan,
    phases: [{ key: 'bf', tpl: 0, name: 'Black Friday weekend', start: sale.start, end: sale.end, offer: 'Buy one belt, get one 50% off' }],
  };
  if (variant !== 'after') {
    const i = 2, H = hourIn(now, tz);
    const hours = hoursFor(i, H);
    const cum = SHARE.slice(0, H + 1).reduce((a, b) => a + b, 0);
    out.live = { date: today, in_sale: true, as_of: new Date(now - 4 * 60e3).toISOString(), hours,
      today: { sales: sumK(hours, 'sales'), spend: sumK(hours, 'spend'), orders: sumK(hours, 'orders') },
      day: { goal: GOALS[i], spend_budget: SPEND[i], plan_now: r2(GOALS[i] * cum) } };
  }
  return out;
}

/* a Metric as metrics.js returns it, for the fields the page reads */
const metric = (key, label, value, format, f = {}) => ({ key, label, value: value == null ? null : r2(value), format, currency: 'USD', source: f.source || src('shopify'),
  window: f.window || null, asOf: f.asOf || null, state: value == null ? 'pending' : f.partial ? 'partial_day' : 'ok', stateNote: value == null ? 'Not synced for this window yet' : f.partial ? 'Today so far' : null,
  compare: null, goal: null, series: f.series || null, breakdown: f.breakdown || null, scope: 'all', includes: null, brandId: 'brand_northlake_golf' });

const ADS = [
  ['BF Bundle | Video A', 'video', 'Black Friday | New people', 0.31, 2.9], ['Belt stack | Still 2', 'image', 'Black Friday | New people', 0.18, 3.4],
  ['Gift guide | Creator Jo', 'video', 'Black Friday | New people', 0.14, 2.2], ['Past buyers | 50% off', 'image', 'Past buyers', 0.09, 5.1],
  ['Putter cover | UGC', 'video', 'Black Friday | New people', 0.11, 1.6], ['Holiday tee | Still 1', 'image', 'Past buyers', 0.05, 2.7], ['Bundle | Carousel', 'image', 'Black Friday | New people', 0.04, 0],
];
/* every ad's credited sales together sit at 92% of the Meta row (the rest is ads too small to list), so the top ads
   never add up past the channel they belong to */
const ADS_FIT = 0.92 / ADS.reduce((t, a) => t + a[3] * (a[4] / 2.45), 0);
const CHANGES = [
  [7.2, 'Pat Doyle', 'Budget: campaign "BFCM 2026" budget $6,000/day to $7,500/day (+25%)', 'BFCM 2026', 'budget'],
  [8.75, 'Sam Rivera', 'Paused ad "Bundle | Carousel 2"', 'Bundle | Carousel 2', 'status'],
  [9.5, 'Pat Doyle', 'Turned on ad "Gift guide | Creator Jo"', 'Gift guide | Creator Jo', 'status'],
  [10.4, 'Strategist', 'Budget: ad set "Past buyers" spend cap $600/day to $750/day', 'Past buyers', 'budget'],
  [11.1, 'Sam Rivera', 'Google: campaign "Search | Brand" budget $400/day to $500/day', 'Search | Brand', 'budget'],
  [12.3, 'Pat Doyle', 'Paused ad "Holiday tee | Still 3"', 'Holiday tee | Still 3', 'status'],
  [13.6, 'Sam Rivera', 'Budget: campaign "Holiday gifts | CBO" budget $1,000/day to $1,200/day (+20%)', 'Holiday gifts | CBO', 'budget'],
  [15.2, 'Pat Doyle', 'Turned on ad "Belt stack | Still 4"', 'Belt stack | Still 4', 'status'],
  [17.4, 'Sam Rivera', 'Klaviyo: sent "Last call: 50% off the second belt"', 'Email', 'email'],
  [19.1, 'Pat Doyle', 'Budget: ad set "Past buyers" spend cap $750/day to $900/day', 'Past buyers', 'budget'],
];

/** Everything the page draws for one day, in real mode's shapes. */
export function sampleBundle({ brand, day, variant = 'live', team = true, now = Date.now() } = {}) {
  const tz = (brand && brand.tz) || 'America/Chicago';
  /* dev only: &at=14:30 in the address reads the sample world at that brand time today (screenshots at any hour) */
  const atQ = typeof location !== 'undefined' ? /[?&]at=(\d{1,2}):(\d{2})/.exec(String(location.hash) + String(location.search)) : null;
  if (atQ) now += ((+atQ[1] * 60 + +atQ[2]) - minutesIn(now, tz)) * 60e3;
  const war = sampleWar({ variant, tz, now });
  /* dev only: &data=hold and &data=cut in the address show the check-in's other calls (the review needs to reach them).
     The live hours after the check-in carry more spend, so the since check-in MER is the one the call was made on. */
  const dataQ = typeof location !== 'undefined' ? /[?&]data=(hold|cut)\b/.exec(String(location.hash) + String(location.search)) : null;
  if (dataQ && team && war.live) {
    const mins = minutesIn(now, tz), atMs = mins >= 600 ? now - (mins - 521) * 60e3 : now - 100 * 60e3;
    const h0 = hourIn(atMs, tz), want = dataQ[1] === 'hold' ? 2.31 : 1.62;
    const inn = war.live.hours.filter(x => x.hour >= h0), k = sumK(inn, 'sales') / (sumK(inn, 'spend') * want);
    if (isFinite(k) && k > 0) inn.forEach(x => { x.spend = r2(x.spend * k); });
    war.live.today.spend = sumK(war.live.hours, 'spend');
  }
  const today = war.today, sale = war.sale;
  const shown = day && day >= sale.start && day <= sale.end && day <= today ? day : variant === 'after' ? sale.end : today;
  const isToday = shown === today;
  const idx = d => Math.round((Date.parse(d + 'T12:00:00Z') - Date.parse(sale.start + 'T12:00:00Z')) / 864e5);
  const asOf = new Date(now - 4 * 60e3).toISOString();
  /* each sale day so far: the closed days whole, today from the live hours */
  const daysSoFar = [];
  for (let d = sale.start; d <= sale.end && d <= today; d = addDays(d, 1)) {
    const hrs = d === today && war.live ? war.live.hours : hoursFor(idx(d), 23);
    daysSoFar.push({ date: d, sales: sumK(hrs, 'sales'), spend: sumK(hrs, 'spend'), orders: sumK(hrs, 'orders'), hours: hrs });
  }
  const D = daysSoFar.find(x => x.date === shown);
  const win = { from: shown, to: shown, partial: isToday, days: 1, preset: isToday ? 'today' : 'custom', tz };
  const saleWin = { from: sale.start, to: daysSoFar[daysSoFar.length - 1].date, partial: daysSoFar.some(x => x.date === today), days: daysSoFar.length, preset: 'custom', tz };
  const f = { window: win, asOf, partial: isToday };
  const spendRows = [{ id: 'meta', label: 'Meta', value: r2(D.spend * 0.76), source: src('meta') }, { id: 'google', label: 'Google', value: r2(D.spend * 0.2), source: src('google') }];
  spendRows.push({ id: 'extra', label: 'Custom ad spend', value: r2(D.spend - spendRows[0].value - spendRows[1].value), source: src('app', 'Brand costs') });
  const nc = Math.round(D.orders * 0.58), newRev = D.sales * 0.55;
  const dayM = {
    sales: metric('store_sales', 'Store sales', D.sales, 'money', f),
    spend: metric('ad_spend', 'Ad spend', D.spend, 'money', { ...f, source: src('mixed'), breakdown: { rows: spendRows } }),
    mer: metric('store_mer', 'Store MER', D.sales / D.spend, 'ratio', { ...f, source: src('app', 'Store sales over Ad spend') }),
    orders: metric('orders', 'Orders', D.orders, 'count', f),
    aov: metric('aov', 'AOV', D.sales / D.orders, 'money_precise', f),
    newCustomers: metric('new_customers', 'New customers', nc, 'count', { ...f, source: src('triple_whale') }),
    cac: metric('cac', 'CAC', D.spend / nc, 'money_precise', { ...f, source: src('app') }),
    ncMer: metric('new_customer_mer', 'New customer MER', newRev / D.spend, 'ratio', { ...f, source: src('app') }),
  };
  const sS = sumK(daysSoFar, 'sales'), sP = sumK(daysSoFar, 'spend');
  const sf = { window: saleWin, asOf, partial: saleWin.partial };
  const saleM = {
    sales: metric('store_sales', 'Store sales', sS, 'money', { ...sf, series: daysSoFar.map(x => ({ date: x.date, value: x.sales })) }),
    spend: metric('ad_spend', 'Ad spend', sP, 'money', { ...sf, source: src('mixed'), series: daysSoFar.map(x => ({ date: x.date, value: x.spend })) }),
    mer: metric('store_mer', 'Store MER', sS / sP, 'ratio', { ...sf, source: src('app', 'Store sales over Ad spend') }),
  };
  /* the day by the hour, as metrics.dayHours answers it */
  const hs = Array(24).fill(null), hp = Array(24).fill(null);
  D.hours.forEach(x => { hs[x.hour] = x.sales; hp[x.hour] = x.spend; });
  let cs = 0, cp = 0;
  const mer = hs.map((v, i) => { if (v == null) return null; cs += v; cp += hp[i]; return cp >= Math.max(20, 0.03 * D.spend) ? r2(cs / cp) : null; });
  const hours = { date: shown, today: isToday, sales: hs, spend: hp, mer, now: isToday ? D.hours.length - 1 : null, total: D.sales, spendTotal: D.spend, orders: D.orders, asOf,
    source: isToday ? src('triple_whale', 'Live, Shopify takes over after midnight', 'Triple Whale live') : src('shopify'), scope: 'all', scopeLabel: 'All channels, online store split not read yet',
    state: isToday ? 'partial_day' : 'ok', stateNote: isToday ? 'Today so far' : null };
  const credit = { rows: [
    { id: 'meta', label: 'Meta', revenue: r2(spendRows[0].value * 2.45), nc: Math.round(nc * 0.5), platformRevenue: r2(spendRows[0].value * 3.1) },
    { id: 'google', label: 'Google', revenue: r2(spendRows[1].value * 3.2), nc: Math.round(nc * 0.18), platformRevenue: r2(spendRows[1].value * 3.6) },
    { id: 'email', label: 'Email and SMS', revenue: r2(D.sales * 0.11), nc: Math.round(nc * 0.06), platformRevenue: null },
  ], asOf, state: 'ok', pending: isToday };
  /* changes on the day, newest first; today only the ones before now */
  const nowH = isToday ? hourIn(now, tz) + 0.5 : 24;
  const offset = (() => { const p = new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'longOffset' }).formatToParts(new Date(shown + 'T12:00:00Z')).find(x => x.type === 'timeZoneName'); const m = /GMT([+-])(\d{2}):(\d{2})/.exec(p ? p.value : ''); return m ? (m[1] === '-' ? -1 : 1) * (+m[2] * 60 + +m[3]) : -360; })();
  const at = hh => new Date(Date.parse(shown + 'T00:00:00Z') + Math.round(hh * 60 - offset) * 60e3).toISOString();
  /* the log agrees with the check-in in every state: on &data=cut and &data=hold no raise sits on the campaigns the
     check-in cuts or holds (BFCM 2026 and its Past buyers set); the move's "from" is the budget the log ends on */
  const dq = typeof location !== 'undefined' ? /[?&]data=(hold|cut)\b/.exec(String(location.hash) + String(location.search)) : null;
  const held = dq && team && isToday ? ['BFCM 2026', 'Past buyers'] : [];
  const changes = { rows: CHANGES.filter(c => c[0] < nowH && !(c[4] === 'budget' && held.includes(c[3]))).map((c, i) => ({ id: 'sd_' + shown + '_' + i, at: at(c[0]), actor: c[1], summary: c[2], objectName: c[3], category: c[4], objectType: null, folded: 0 })).reverse(),
    capped: false, asOf, state: 'ok', stateNote: null };
  const metaSales = credit.rows[0].revenue, metaSpend = spendRows[0].value;
  const ads = ADS.map(([name, media, adset, share, roas], i) => {
    const spend = r2(metaSpend * share), revenue = r2(roas ? metaSales * share * (roas / 2.45) * ADS_FIT : 0), purchases = Math.round(revenue / AOV);
    return { id: 'sd_ad_' + (i + 1), name, status: 'active', mediaType: media, thumb: null, videoUrl: null, landingUrl: null, campaign: 'BFCM 2026', adsetId: null, adsetName: adset,
      spend, impressions: Math.round(spend * 62), clicks: Math.round(spend * 0.8), ctr: 0.013, cpm: 16, cpc: 1.25, frequency: 1.8, hook: null, hold: null, atc: null, checkouts: null,
      purchases, revenue, roas: spend ? revenue / spend : null, cpa: purchases ? spend / purchases : null, platformPurchases: null, platformRevenue: null, firstClickRevenue: null, lastClickRevenue: null,
      curve: null, age: 10, tags: {}, call: null, attribution: 'tw_pixel', window: win, source: src('meta'), asOf };
  });
  /* the check-in: today, the team only. 8:41am when the day is past 10am, else 100 minutes ago; before 1:40am the
     last check-in was yesterday's, which the page never reads as today's (checkInToday) */
  let call = null;
  if (team && isToday) {
    const mins = minutesIn(now, tz);
    const atMs = mins >= 600 ? now - (mins - 521) * 60e3 : now - 100 * 60e3;
    /* the shape calls.warRoomCall answers (kind, label, reason, facts, the next check-in) */
    const c = { id: 'war:brand_northlake_golf', kind: 'raise', label: 'Raises allowed', tone: 'good', asOf: new Date(atMs).toISOString(), expiresAt: new Date(atMs + 6 * 3600e3).toISOString(), expired: false, handsOff: false,
      reason: 'MER since the last check-in is over the 2.60x goal, so raises are allowed and cuts are held.', rule: 'Store light: the now decides',
      facts: [{ label: 'Store MER today', value: r2(D.sales / D.spend).toFixed(2) + 'x', tone: 'good' }] };
    call = checkInToday(c, today, tz) ? c : null;
  }
  /* the check-in's campaign calls (calls.callFor -> warCampaignCall), the new look's moves */
  const camp = (id, name, kind, label, reason, action) => ({ id: 'war:brand_northlake_golf:' + id, level: 'campaign', objectId: id, objectName: name, kind, label, tone: kind === 'raise' ? 'good' : kind === 'cut' ? 'bad' : 'quiet', reason, origin: 'war_room', expired: false, handsOff: false, facts: [], action });
  const moves = call ? { slot: today + 'T' + String(hourIn(Date.parse(call.asOf), tz)).padStart(2, '0'), calls: [
    camp('cmp_nl_bfcm', 'BFCM 2026', 'raise', 'Raise 25%', 'ROAS 3.1x today and 3.4x since the check-in, over the 2.50x line.', { kind: 'raise', summary: 'Raise 25%: $7,500/day to $9,375/day', before: 7500, after: 9375 }),
    camp('cmp_nl_ever', 'Evergreen | CBO', 'raise', 'Raise 25%', 'ROAS 2.9x today, over the 2.50x line, with room under the Meta limit.', { kind: 'raise', summary: 'Raise 25%: $700/day to $875/day', before: 700, after: 875 }),
    camp('cmp_nl_lead', 'Giveaway | Leads', 'hold', 'Hold', 'A leads campaign: judged on cost per lead, not ROAS.', null),
  ] } : null;
  if (dataQ && call && moves) {
    if (dataQ[1] === 'hold') {
      Object.assign(call, { kind: 'hold', label: 'Hold', tone: 'quiet', reason: 'MER since the last check-in is over break-even but under the 2.60x goal, so budgets hold where they are.' });
      moves.calls = [camp('cmp_nl_bfcm', 'BFCM 2026', 'hold', 'Hold', 'ROAS 2.3x since the check-in: between the hold line and the goal.', null), moves.calls[1], moves.calls[2]].map((c, i) => (i === 1 ? { ...c, kind: 'hold', label: 'Hold', action: null, reason: 'ROAS 2.4x since the check-in, under the 2.50x line.' } : c));
    } else {
      Object.assign(call, { kind: 'cut', label: 'Cuts only', tone: 'bad', reason: 'MER since the last check-in fell under the 2.00x break-even, so cuts are allowed and raises are held.' });
      moves.calls = [
        camp('cmp_nl_bfcm', 'BFCM 2026', 'cut', 'Cut 20%', 'ROAS 1.4x since the check-in, under the 2.50x line for 6 hours.', { kind: 'cut', summary: 'Cut 20%: $7,500/day to $6,000/day', before: 7500, after: 6000 }),
        camp('cmp_nl_ever', 'Evergreen | CBO', 'cut', 'Cut 20%', 'ROAS 1.7x since the check-in, under the 2.50x line.', { kind: 'cut', summary: 'Cut 20%: $700/day to $560/day', before: 700, after: 560 }),
        moves.calls[2]];
    }
    call.facts = [];
  }
  /* dev only: &data=worst in the address puts realistic worst-case names on the moves, ads and changes (break-ui) */
  if (typeof location !== 'undefined' && /[?&]data=worst/.test(String(location.hash) + String(location.search))) {
    const LONG = 'BFCM 2026 | Advantage+ Shopping | New people, buyers excluded (Purchase 180d) | US + CA | Creator videos B';
    if (moves) { moves.calls[0].objectName = LONG; moves.calls[1].objectName = 'Evergreen|CBO|AllProducts|Broad|Advantage+Audience|Purchase|7dClick1dView'; moves.calls[0].action.summary = 'Raise 25%: $12,480/day to $15,600/day'; }
    if (ads[0]) ads[0].name = 'BFCM-2026_UGC_JessicaMontgomery-Fitzgerald_Hook3_RealisticReaction_4x5_v12_FINAL';
    if (ads[0]) ads[0].adsetName = LONG;
    /* the newest change set the budget the waiting move starts from, so the log never shows the move as done */
    if (changes.rows[0]) Object.assign(changes.rows[0], { summary: 'Budget: campaign "' + LONG + '" budget $9,984.00/day to $12,480.00/day (+25%)', objectName: LONG, category: 'budget' });
    if (moves) Object.assign(moves.calls[0].action, { before: 12480, after: 15600 });
  }
  return { now, war, sale, today, day: shown, isToday, dayM, saleM, hours, credit, changes, ads: { rows: ads, state: 'ok', stateNote: null, asOf }, call, moves,
    goal: { value: 2.6, name: 'Sale goal 2.60x', rung: 'sale' }, breakEven: { value: 2.0, name: 'Break-even 2.00x' }, spendFails: [], asOf };
}
