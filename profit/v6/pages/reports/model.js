/* Reports: the pure parts (no DOM, no network), tested in tests/reports.mjs.
     periods: the latest full week (Monday to Sunday, brand time) or full month, stepping, the start in the address
     platformRows: the "by platform" table rows from metrics.js answers, plus the one row the page must add so the
       rows reach the store total ("Not from an ad" = store minus the credited rows). LOCAL HELPER:
       this subtraction belongs in metrics.js (a Reports breakdown); listed as open. Nothing else works a number out.
     reportState: the state chip words from a /api/reports row
     bestAds: the 4 ads by spend above a floor, lead ads left out
     fromFrozen: a sent report's data_json in the shapes the page draws; liveMoved: the Live now line
     merScale / axisTicks / onPeriodDays / everyDayRead: the day charts; weekBuckets: week by week (sums only)
     paceMonth / planToDate: the month a week sits in and the plan to date, pro rata; tileMissing, wholeDollars */

const d0 = s => new Date(s + 'T12:00:00Z');
const ymd = d => d.toISOString().slice(0, 10);
export const addDays = (s, n) => { const d = d0(s); d.setUTCDate(d.getUTCDate() + n); return ymd(d); };
const okYmd = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(d0(s)) && ymd(d0(s)) === s;
/** Monday of the week a date sits in. */
export const mondayOf = s => addDays(s, -((d0(s).getUTCDay() + 6) % 7));
const firstOf = s => s.slice(0, 8) + '01';
const lastOf = s => { const d = d0(firstOf(s)); d.setUTCMonth(d.getUTCMonth() + 1); d.setUTCDate(0); return ymd(d); };
const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** The latest full period on a brand's local date: { kind, from, to }. */
export function latestPeriod(kind, today) {
  if (kind === 'monthly') { const to = addDays(firstOf(today), -1); return { kind, from: firstOf(to), to }; }
  const from = addDays(mondayOf(today), -7);
  return { kind: 'weekly', from, to: addDays(from, 6) };
}
/** The period a start date in the address asks for, snapped to a Monday or a 1st, never past the latest full one. */
export function periodFor(kind, start, today) {
  const latest = latestPeriod(kind, today);
  if (!okYmd(start)) return latest;
  const from = kind === 'monthly' ? firstOf(start) : mondayOf(start);
  if (from > latest.from) return latest;
  return { kind: latest.kind, from, to: kind === 'monthly' ? lastOf(from) : addDays(from, 6) };
}
/** One period back (dir -1) or on (dir +1); null past the latest full one. */
export function stepPeriod(p, dir, today) {
  const latest = latestPeriod(p.kind, today);
  let from;
  if (p.kind === 'monthly') { const d = d0(p.from); d.setUTCMonth(d.getUTCMonth() + dir); from = ymd(d); }
  else from = addDays(p.from, 7 * dir);
  if (from > latest.from) return null;
  return { kind: p.kind, from, to: p.kind === 'monthly' ? lastOf(from) : addDays(from, 6) };
}
/** "October" for a month (with the year when it is not this year), the dates for a week. */
export function periodName(p, datesLabel, today) {
  if (p.kind === 'monthly') { const m = MONTH[+p.from.slice(5, 7) - 1]; return p.from.slice(0, 4) === String(today).slice(0, 4) ? m : m + ' ' + p.from.slice(0, 4); }
  return datesLabel(p.from, p.to);
}
/** The plan window after a period: the next week, or the next month by name. */
export function nextName(p) {
  if (p.kind === 'monthly') { const d = d0(p.from); d.setUTCMonth(d.getUTCMonth() + 1); return MONTH[d.getUTCMonth()]; }
  return null;
}
/** The start of a period in the address: '?start=2026-11-16' (other keys kept). */
export function startFromQuery(q) { const m = /(?:^|&)start=(\d{4}-\d{2}-\d{2})(?:&|$)/.exec(String(q || '')); return m ? m[1] : null; }
export function withStart(q, start) {
  const rest = String(q || '').split('&').filter(x => x && !/^start=/.test(x));
  return [...rest, start ? 'start=' + start : null].filter(Boolean).join('&');
}

/* ---------- notes ---------- */
/** A state note fit for the screen: a server answer pasted into an error (JSON, a stack) becomes a short sentence. */
export function plainNote(note, what = 'this') {
  if (note == null || note === '') return null;
  /* sentence by sentence, so a plain finding after a pasted answer survives ("Meta: {...}. The store read says ...") */
  const parts = String(note).split(/\.\s+(?=The |[A-Z][a-z]+: )/);
  const out = parts.map(s => {
    if (!/[{}\[\]"]/.test(s) && s.length <= 200) return s.replace(/\.$/, '');
    const lead = /^([A-Za-z ]{2,24}):\s*[{\[]/.exec(s);
    return (lead ? lead[1] + ': c' : 'C') + 'ould not read ' + what + ' right now';
  });
  return [...new Set(out)].join('. ') + '.';
}

/* ---------- by platform ---------- */
export const PLAT = ['meta', 'google', 'tiktok'];
const PNAME = { meta: 'Meta', google: 'Google', tiktok: 'TikTok' };
const r2 = n => Math.round(n * 100) / 100;
/**
 * platformRows({ store, spend, credited, roas })
 *   store: the store sales Metric (value)
 *   spend: the ad spend Metric (breakdown.rows: { id, label, value, share, source })
 *   credited: { meta: Metric, google: Metric, tiktok: Metric } (credited sales by the model in use)
 *   roas: { meta: Metric, ... }
 * -> { rows: [{ id, label, spend, spendShare, sales, roas, roasPrev, state, note, kind }], total: { spend, sales },
 *      remainder, overCredited, addsUp: { sales, spend } }
 * Rows: each connected ad platform in a fixed order, then spend rows that are not one of the three (Amazon ads,
 * Pinterest, extra costs), then "Not from an ad" when the credited rows fall short of the store.
 * When a model credits one order to more than one platform the rows can pass the store: no remainder row, and
 * overCredited says by how much (the page names it, never forces the sum).
 */
/** The connected platforms whose own spend read failed. metrics.adSpend leaves a failed platform out of the total and
    names it in stateNote ("Meta: ..."), with state still 'ok', so the total is short by that platform. -> ['Meta'] */
export function spendUnread(spend) {
  const note = spend && spend.stateNote ? String(spend.stateNote) : '';
  if (!note) return [];
  const listed = new Set(((spend.breakdown && spend.breakdown.rows) || []).map(r => r.id));
  return PLAT.filter(id => !listed.has(id) && note.split('. ').some(part => part.startsWith(PNAME[id] + ':'))).map(id => PNAME[id]);
}
export function platformRows({ store, spend, credited = {}, roas = {} } = {}) {
  const sRows = (spend && spend.breakdown && spend.breakdown.rows) || [];
  const byId = Object.fromEntries(sRows.map(r => [r.id, r]));
  const rows = [];
  for (const id of PLAT) {
    const c = credited[id], sp = byId[id];
    if (!c && !sp) continue;
    if (c && c.state === 'not_connected' && !sp) continue;
    rows.push({ id, kind: 'platform', label: PNAME[id], spend: sp ? sp.value : null, spendShare: sp ? sp.share : null,
      sales: c ? c.value : null, roas: roas[id] ? roas[id].value : null, roasPrev: roas[id] && roas[id].compare ? roas[id].compare.value : null,
      state: c ? c.state : 'pending', note: c && c.value == null ? plainNote(c.stateNote, 'sales') : null, source: sp ? sp.source : null, salesSource: c ? c.source : null });
  }
  for (const sp of sRows) {
    if (PLAT.includes(sp.id)) continue;
    const other = sp.id === 'other';
    rows.push({ id: sp.id, kind: 'spend_only', label: other ? 'Other paid' : sp.label, spend: sp.value, spendShare: sp.share, sales: null, roas: null, roasPrev: null, state: 'ok',
      note: other ? 'Creator fees and other costs. Spend only' : 'Spend only. Sales not credited here', source: sp.source });
  }
  /* a platform that spent but whose credited sales were not read: its sales sit inside the remainder, so the rows
     cannot be called a match (never a false all clear) */
  const unread = rows.filter(r => r.kind === 'platform' && r.sales == null && (r.spend || 0) > 0).map(r => r.label);
  /* a platform whose spend read failed: the spend total leaves it out, so spend can never be called a match */
  const spendGap = spendUnread(spend);
  spendGap.forEach(label => { const r = rows.find(x => x.kind === 'platform' && x.label === label); if (r) { r.spendNote = 'Not read'; } });
  const storeV = store && store.value != null ? store.value : null;
  const creditedSum = r2(rows.reduce((t, r) => t + (r.kind === 'platform' && r.sales != null ? r.sales : 0), 0));
  let remainder = null, overCredited = null;
  if (storeV != null) {
    const gap = r2(storeV - creditedSum);
    if (gap >= 0.005) {
      remainder = gap;
      rows.push({ id: 'direct', kind: 'remainder', label: unread.length ? 'Not from an ad or not read' : 'Not from an ad', spend: null, spendShare: null, sales: gap, roas: null, roasPrev: null, state: 'ok',
        note: unread.length ? `Email, SMS, direct, organic and ${unread.join(' and ')} sales (not read)` : 'Email, SMS, direct, organic and anything the model did not credit' });
    } else if (gap <= -0.005) overCredited = -gap;
  }
  const totalSpend = spend && spend.value != null ? spend.value : null;
  const spendSum = r2(rows.reduce((t, r) => t + (r.spend || 0), 0));
  const salesSum = r2(rows.reduce((t, r) => t + (r.sales || 0), 0));
  return {
    rows, remainder, overCredited, creditedSum, unread, spendGap,
    total: { spend: totalSpend, sales: storeV },
    addsUp: { spend: totalSpend == null ? null : !spendGap.length && Math.abs(spendSum - totalSpend) < 0.02, sales: storeV == null ? null : overCredited == null && !unread.length && Math.abs(salesSum - storeV) < 0.02 },
    spendSum, salesSum,
  };
}
/** The adds-up bar's segments, or null when the bar would lie (a model that credits twice: shares past 100%). */
export function salesSegments(t) {
  if (!t || t.overCredited != null) return null;
  return t.rows.filter(r => r.sales > 0).map(r => ({ id: r.kind === 'remainder' ? 'direct' : r.kind === 'spend_only' ? 'other' : r.id, label: r.label, value: r.sales, rowId: r.id }));
}
/** The footer line under the table: { tone: 'ok'|'warn', text }. money formats a number. */
/* A gap that prints as no gap is no gap: "Rows reach $3,545 of $3,545" is shown as the green Adds up, never a warning
   (a stored total and its stored rows can differ by cents). A real gap is named with its size. */
export function addsUpLine(t, money) {
  const store = money(t.total.sales), spend = money(t.total.spend);
  if (t.overCredited != null) return { tone: 'warn', text: `This model credits some orders to more than one platform: rows reach ${money(t.salesSum)} against the store's ${store}. The bar is left out.` };
  if (t.unread.length) {
    const gap = t.remainder != null ? `, so ${money(t.remainder)} of the store's ${store} is not split by platform` : '';
    return { tone: 'warn', text: `Does not add up by platform yet: ${t.unread.join(' and ')} sales not read${gap}.` };
  }
  if (t.spendGap && t.spendGap.length) return { tone: 'warn', text: `Does not add up yet: ${t.spendGap.join(' and ')} spend not read, so the ${spend} of ad spend leaves ${t.spendGap.length > 1 ? 'them' : 'it'} out.` };
  const salesOk = t.addsUp.sales === true || (t.total.sales != null && money(t.salesSum) === store);
  const spendOk = t.addsUp.spend !== false || money(t.spendSum) === spend;
  if (salesOk && spendOk) return { tone: 'ok', text: `Adds up: rows reach the store's ${store}${t.total.spend != null ? `. Spend adds up to ${spend}` : ''}.` };
  const gapText = (a, b) => { const g = r2(a - b); return g > 0 ? ` (${money(g)} over)` : ` (${money(-g)} short)`; };
  const parts = [];
  if (!salesOk) parts.push(`${money(t.salesSum)} of ${store} in sales${t.total.sales != null ? gapText(t.salesSum, t.total.sales) : ''}`);
  if (!spendOk) parts.push(`${money(t.spendSum)} of ${spend} in spend${t.total.spend != null ? gapText(t.spendSum, t.total.spend) : ''}`);
  return { tone: 'warn', text: `Rows reach ${parts.join(' and ')}.` };
}

/* ---------- what we changed ---------- */
/** A change the platform made itself (Meta delivery and status events, Google's automatic changes), not the team or
    the app: no actor, or an actor that is the platform. A manual row is always the team's. Same rule as Home. */
export function isPlatformChange(r) {
  if (!r || r.manual) return false;
  const a = String(r.actor || '').trim();
  return !a || /^(meta|facebook|google|google ads|system|automated)$/i.test(a);
}

/* ---------- the report as sent (reports.data_json) ---------- */
const MODEL_SEND = { tw_pixel: 'lastPlatformClick', tw_first: 'fullFirstClick', tw_last: 'fullLastClick', tw_linear: 'linear' };
/** The model a report is frozen in: the brand's Triple Whale default (last platform click). */
export const FROZEN_MODEL = 'tw_pixel';
const nn = v => (v != null && v !== '' && isFinite(+v) ? +v : null);
const ratio = (a, b) => (a != null && b ? a / b : null);
/**
 * fromFrozen(data, { sourceName }) -> the same shapes the page draws from metrics.js (value, compare, series,
 * breakdown), read from a sent report's data_json. Nothing is re-counted: totals, previous, channels, attr and
 * chart are placed as stored. Two small steps, both named: the spend row "Other paid" is the stored total minus
 * the stored platform rows, and MER by day is the stored day sales over the stored day spend.
 */
/* The store sales scope frozen into a report (account-health reportData, 2026-12-01): 'web' = the Shopify Online Store
   only; anything else (or a report made before the split) counts every channel. */
export const FROZEN_SCOPE = {
  web: { id: 'web', label: 'Online store only', webOnly: true },
  all: { id: 'all', label: 'All channels', webOnly: false },
};
export const frozenScope = data => (data && data.store_scope === 'web' ? FROZEN_SCOPE.web : FROZEN_SCOPE.all);
export function fromFrozen(data, { sourceName = 'Report as sent' } = {}) {
  if (!data || !data.totals) return null;
  /* previous: null = the report has no compare (its earlier period was counted on every channel): no compare anywhere */
  const t = data.totals, pv = data.previous || null, src = { id: 'app', name: sourceName };
  const M = (value, format, prev, extra = {}) => ({ value: nn(value), format, compare: pv && nn(prev) != null ? { value: nn(prev) } : null, state: nn(value) == null ? 'pending' : 'ok', stateNote: null, source: src, ...extra });
  const chart = (data.chart || []).filter(d => d && d.date);
  const series = k => chart.map(d => ({ date: d.date, value: nn(d[k]) }));
  const spendTotal = nn(t.spend);
  const sRows = (data.channels || []).filter(c => c && c.id !== 'email' && c.cur && nn(c.cur.spend) > 0)
    .map(c => ({ id: c.id, label: c.label || PNAME[c.id] || c.id, value: nn(c.cur.spend) }));
  const listed = sRows.reduce((a, r) => a + r.value, 0);
  /* a stored total a few cents off its stored rows is rounding, not an Other paid row: a row needs a dollar or more */
  if (spendTotal != null && spendTotal - listed >= 1) sRows.push({ id: 'other', label: 'Other paid', value: r2(spendTotal - listed) });
  sRows.forEach(r => { r.share = spendTotal ? r.value / spendTotal : null; r.source = src; });
  const attr = (data.attr && data.attr.channels && data.attr.channels[MODEL_SEND[FROZEN_MODEL]]) || null;
  const credited = {}, roas = {};
  for (const id of PLAT) {
    const c = (data.channels || []).find(x => x && x.id === id);
    const a = attr && attr[id];
    if (!c && !a) continue;
    const rev = a ? nn(a.revenue) : c && c.cur ? nn(c.cur.revenue) : null;
    credited[id] = { value: rev, state: rev == null ? 'pending' : 'ok', stateNote: null, source: src };
    if (c && c.cur) roas[id] = { value: nn(c.cur.roas), compare: c.prev && nn(c.prev.roas) != null ? { value: nn(c.prev.roas) } : null };
  }
  const email = (data.channels || []).find(c => c && c.id === 'email');
  const ret = nn(t.orders) != null && nn(t.new_orders) != null ? nn(t.orders) - nn(t.new_orders) : null;
  return {
    store: M(t.sales, 'money', pv && pv.sales, { series: series('sales'), label: 'Store sales',
      compareSeries: Array.isArray(data.previous_chart) ? data.previous_chart.filter(d => d && d.date).map(d => ({ date: d.date, value: nn(d.sales) })) : null }),
    spend: M(t.spend, 'money', pv && pv.spend, { series: series('spend'), breakdown: { rows: sRows } }),
    mer: M(t.mer, 'ratio', pv && pv.mer, { series: chart.map(d => ({ date: d.date, value: ratio(nn(d.sales), nn(d.spend)) })) }),
    nc: M(t.new_orders, 'count', pv && pv.new_orders, chart.some(d => nn(d.new_orders) != null) ? { series: series('new_orders') } : {}),
    ncCost: M(t.ncpa, 'money', pv && pv.ncpa),
    avg: M(t.aov, 'money', pv && pv.aov),
    ord: M(t.orders, 'count', pv && pv.orders, { ...(chart.some(d => nn(d.orders) != null) ? { series: series('orders') } : {}), breakdown: ret != null ? { rows: [{ id: 'returning', value: ret, share: nn(t.orders) ? ret / nn(t.orders) : null }] } : null }),
    credited, roas,
    emailOwn: email && email.cur && nn(email.cur.revenue) != null ? { value: nn(email.cur.revenue), label: email.label || 'Email' } : null,
    pacing: data.pacing || null,
    weeks: Array.isArray(data.weeks) ? data.weeks : null,
    generatedAt: data.generated_at || null,
    scope: frozenScope(data),
    noCompare: pv == null,
    previousNote: pv == null ? (typeof data.previous_note === 'string' && data.previous_note ? data.previous_note : 'No compare with the period before.') : null,
  };
}
/** "Live now" for a sent report: the live value only when it moved from the frozen one (half a dollar or more). */
export function liveMoved(frozen, live) {
  if (frozen == null || live == null) return null;
  return Math.abs(live - frozen) >= 0.5 ? live : null;
}

/* ---------- day charts ---------- */
/** The y top for a MER line: about 3x the goal (never below the third highest day) so one or two huge days cannot
    flatten the rest; points over it are drawn at the top with a cap. -> { max, clipped: [index] } */
export function merScale(values, goal) {
  const v = (values || []).map(x => (x == null ? null : +x));
  const real = v.filter(x => x != null).sort((a, b) => b - a);
  if (!real.length) return { max: goal ? goal * 1.5 : 1, clipped: [] };
  /* about 3x the goal, but never below the third highest day: only one or two outliers get a cap */
  const third = real[Math.min(2, real.length - 1)] * 1.15;
  const cap = goal ? Math.max(goal * 3, third) : real.length > 2 ? Math.max(real[1] * 1.6, third) : Infinity;
  let max = Math.min(real[0] * 1.1, cap);
  if (goal) max = Math.max(max, goal * 1.25);
  return { max, clipped: v.map((x, i) => (x != null && x > max ? i : -1)).filter(i => i >= 0) };
}
/** Nice axis ticks from 0 to the first tick at or above max, about count of them. */
export function axisTicks(max, count = 4) {
  if (!(max > 0)) return [0];
  const raw = max / count, p = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / p;
  const step = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p;
  const out = [];
  for (let x = 0; ; x += step) { out.push(+x.toFixed(10)); if (x >= max - 1e-9) break; }
  return out;
}
/** Every day has a value: a sync warning about missing days is dropped then. */
export const everyDayRead = series => !!(series && series.length && series.every(x => x && x.value != null));
/** The day series placed on the period's days (the sample world answers its own default window). */
export function onPeriodDays(series, p) {
  const out = [];
  for (let d = p.from, i = 0; d <= p.to; d = addDays(d, 1), i++) out.push({ ...(series[i] || { value: null }), date: d });
  return series.length ? out : [];
}

/* ---------- week by week (monthly) ---------- */
/** Monday to Sunday buckets from day series: [{ from, to, sales, spend, mer, days, missing }]. Sums only. */
export function weekBuckets(sales, spend) {
  const spAt = Object.fromEntries((spend || []).map(x => [x.date, x.value]));
  const out = [];
  for (const d of sales || []) {
    const m = mondayOf(d.date);
    let w = out.find(x => x.monday === m);
    if (!w) { w = { monday: m, from: d.date, to: d.date, sales: 0, spend: 0, days: 0, missing: 0 }; out.push(w); }
    w.to = d.date; w.days++;
    if (d.value == null) w.missing++; else w.sales = r2(w.sales + d.value);
    if (spAt[d.date] != null) w.spend = r2(w.spend + spAt[d.date]);
  }
  return out.map(({ monday, ...w }) => ({ ...w, mer: w.spend ? w.sales / w.spend : null }));
}

/* ---------- month pace for a week ---------- */
/** The month a week mostly sits in (its Thursday's month) and the part of it the week has reached:
    { month: 'YYYY-MM', from, to, daysElapsed, daysInMonth }. */
export function paceMonth(p) {
  const thu = addDays(p.from, 3);
  const from = firstOf(thu), end = lastOf(thu);
  const to = p.to < end ? p.to : end;
  return { month: thu.slice(0, 7), from, to, daysElapsed: +to.slice(8, 10), daysInMonth: +end.slice(8, 10) };
}
/** The plan to date, pro rata: goal x days reached / days in the month. */
export const planToDate = (goal, pm) => (goal == null || !pm ? null : goal * pm.daysElapsed / pm.daysInMonth);

/** Sales by channel names (audit 12-06: "Other spend" named nothing). 'extra' is the brand's custom ad spend typed in
    Brand settings (metrics.js adSpend, /api/client ad_expense); anything else keeps the label its read gave it. */
export const CHANNEL_NAME = { meta: 'Meta', google: 'Google', tiktok: 'TikTok', pinterest: 'Pinterest', snapchat: 'Snapchat', amazon: 'Amazon', email: 'Klaviyo credits',
  extra: 'Custom ad spend (Brand settings)' };
/** The spend rows for Sales by channel: each platform's own spend; the 'other' gap row keeps its own label. */
export const channelSpendRows = spend => ((spend && spend.breakdown && spend.breakdown.rows) || []).filter(r => !r.negative && r.value != null)
  .map(r => ({ id: r.id, label: r.id === 'other' ? (r.label && r.label !== 'Other' ? r.label : 'Spend not matched to a platform') : r.label, value: r.value }));
/** The "Klaviyo credits" row (audit 12-06, review of PR #544). The email row is ALWAYS Klaviyo's own count: the live
    hub answer's email row (profit/worker/src/hub.js) and a sent report's emailOwn both are, and it overlaps the paid
    rows (Lucky Nov 23-29: platforms $77,142 + email $23,817 against $78,574 of store sales). So it is shown as its
    own line and kept OUT of the sum (sourceRows `outside`) on live and sent reports alike, never added twice.
    -> { credit, outside: ['amazon', 'email'?] } */
export function withEmailRow(credit, emailOwn) {
  const list = (Array.isArray(credit) ? credit : []).map(c => (c && c.id === 'email' ? { ...c, label: CHANNEL_NAME.email } : c));
  if (!list.some(c => c && c.id === 'email') && emailOwn && emailOwn.value != null && +emailOwn.value > 0) list.push({ id: 'email', label: CHANNEL_NAME.email, revenue: +emailOwn.value });
  return { credit: list, outside: list.some(c => c && c.id === 'email') ? ['amazon', 'email'] : ['amazon'] };
}

/** Month pace in plain words (audit 12-06: "Ahead of pace by 12 points" read as good news even for ad spend, where
    running ahead means overspending). value / plan against the share of the month gone, within 3 points = on pace.
    kind 'sales' | 'spend' -> { text, tone: 'good' | 'warn' | null } */
export function paceWords(kind, value, plan, gone) {
  if (!(value != null && isFinite(+value)) || !(+plan > 0) || !(gone > 0)) return null;
  const used = Math.round(+value / +plan * 100), month = Math.round(gone * 100), off = +value / +plan - gone;
  const tail = ` with ${month}% of the month gone`;
  if (kind === 'spend') {
    if (Math.abs(off) < 0.03) return { text: `On budget: ${used}% of the budget spent${tail}.`, tone: null };
    return off > 0 ? { text: `Over budget pace: ${used}% of the budget spent${tail}.`, tone: 'warn' }
      : { text: `Under budget: ${used}% of the budget spent${tail}.`, tone: null };
  }
  if (Math.abs(off) < 0.03) return { text: `On pace: ${used}% of the plan${tail}.`, tone: null };
  return off > 0 ? { text: `Ahead of plan: ${used}% of the plan${tail}.`, tone: 'good' } : { text: `Behind plan: ${used}% of the plan${tail}.`, tone: 'warn' };
}

/* ---------- tile words ---------- */
/** The words under a tile when its value is missing: a zero denominator is a fact, not a failed read. */
export function tileMissing(key, { spend, newCustomers, note } = {}) {
  if ((key === 'store_mer' || key === 'cac') && spend === 0) return 'No ad spend these dates';
  if (key === 'cac' && newCustomers === 0) return 'No new customers';
  return note || 'Not read';
}
/** Table cells are whole dollars; cents only for average order and per customer cost. */
export const wholeDollars = x => (x == null || !isFinite(+x) ? x : Math.round(+x));

/* ---------- state chip ---------- */
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** The row in /api/reports for a period, or null. */
export const reportRowFor = (rows, p) => (rows || []).find(r => r && r.period === p.kind && r.period_start === p.from) || null;
/** { text, tone } for the chip. Tones: good (sent), quiet, warn. tz for the sent day. */
export function reportState(row, tz = 'America/Chicago') {
  if (!row) return { text: 'Not made yet', tone: 'quiet' };
  const st = String(row.status || '').toLowerCase();
  if (st === 'sent' && row.sent_at) {
    const t = new Date(row.sent_at);
    let parts;
    try { parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'short', month: 'short', day: 'numeric' }).formatToParts(t).map(x => [x.type, x.value])); } catch { parts = { weekday: WD[t.getUTCDay()], month: MON[t.getUTCMonth()], day: String(t.getUTCDate()) }; }
    return { text: `Sent ${parts.weekday} ${parts.month} ${parts.day}`, tone: 'good' };
  }
  if (st === 'handled') return { text: 'Own brand', tone: 'quiet' };
  if (st === 'skipped' || st === 'skip') return { text: 'Not sent', tone: 'quiet' };
  const rs = String(row.read_status || '').toLowerCase();
  if (rs === 'approved') return { text: 'Approved', tone: 'good' };
  if (rs === 'drafted') return { text: 'Read drafted', tone: 'warn' };
  return { text: 'Drafted', tone: 'warn' };
}

/* ---------- best ads ---------- */
/** The n ads with the most spend, each over the floor; lead and giveaway ads (by campaign kind) left out. */
export function bestAds(ads, { n = 4, floor = 50 } = {}) {
  return (ads || []).filter(a => a && a.spend != null && a.spend >= floor && !/lead|giveaway/i.test(String((a.campaign && (a.campaign.obj || a.campaign.name)) || a.campaign || '')))
    .sort((a, b) => b.spend - a.spend).slice(0, n);
}

/* ---------- the goal bullet (rpcharts.js goalBullet) ---------- */
/** Where the fill and the ticks sit on a bullet, as fractions of its width, and which label row each tick takes.
    Labels are HTML and clamp inside the bullet (a label at 0 hangs right, at 1 hangs left); two ticks closer than
    `near` of the width take two rows, so their labels never sit on each other.
    -> { fill, ticks: [{ cls, word, value, at, row }], rows } */
export function bulletLayout({ value, goal, breakEven, max, near = 0.42 } = {}) {
  const top = +max > 0 ? +max : Math.max(+value || 0, +goal || 0, +breakEven || 0) * 1.2 || 1;
  const at = v => Math.min(Math.max((+v || 0) / top, 0), 1);
  const ticks = [[breakEven, 'Break-even', 'be'], [goal, 'Goal', 'go']].filter(t => t[0] != null && isFinite(t[0]))
    .map(([v, word, cls]) => ({ cls, word, value: +v, at: at(v), row: 0 }));
  if (ticks.length === 2 && Math.abs(ticks[0].at - ticks[1].at) < near) {
    /* the left one keeps the top row; the right one drops to the second */
    const right = ticks[0].at > ticks[1].at ? ticks[0] : ticks[1];
    right.row = 1;
  }
  return { fill: value == null ? null : at(value), ticks, rows: ticks.some(t => t.row === 1) ? 2 : ticks.length ? 1 : 0, max: top };
}

/** A goal's name with its number in the one number rule ("November goal 2.5x" -> "November goal 2.50x"). */
export function goalName(g, fmt) {
  if (!g || !g.name) return null;
  if (g.format && g.format !== 'ratio') return g.name;
  return String(g.name).replace(/(\d+(?:\.\d+)?)x\b/g, (_, n) => fmt(+n, 'ratio'));
}

/** A change smaller than half a percent reads as flat (no arrow); null when there is nothing to compare. */
export function flatChange(value, prev) {
  if (value == null || !prev) return null;
  const ch = value / prev - 1;
  return isFinite(ch) ? Math.abs(ch) < 0.005 : null;
}

/** The two halves of a window by local date (for paging a change log that filled its limit). */
export function splitDates(from, to) {
  const n = Math.round((Date.parse(to) - Date.parse(from)) / 864e5);
  if (n < 1) return null;
  const mid = addDays(from, Math.floor(n / 2));
  return [[from, mid], [addDays(mid, 1), to]];
}
/** One change log answer from its halves, newest first; capped only if a single day still filled the limit. */
export function mergeChanges(parts) {
  const rows = parts.slice().reverse().flatMap(p => (p && p.rows) || []);
  const byCategory = {};
  rows.forEach(k => { byCategory[k.category || 'other'] = (byCategory[k.category || 'other'] || 0) + 1; });
  const first = parts.find(Boolean) || {};
  return { ...first, rows, capped: parts.some(p => p && p.capped), paged: true, counts: { total: rows.length, folded: parts.reduce((a, p) => a + ((p && p.counts && p.counts.folded) || 0), 0), byCategory },
    state: parts.some(p => p && p.state === 'error') ? 'error' : 'ok', stateNote: parts.map(p => p && p.stateNote).filter(Boolean)[0] || null };
}

/** Triple Whale blended spend against the platforms when the gap is over 5% (metrics.js adSpend gap), else null. */
export function storeSpendGap(spend) {
  /* metrics.js adSpend carries it as m.gap (Cole 11-30, fix 7: never a visible line; the panel's hover note says it) */
  const g = spend && spend.gap;
  return g && g.show ? { store: g.store, platforms: g.platforms, note: g.note } : null;
}

/** The Store MER rule in words, from the same brand setting metrics.js storeSales uses (merChannelsFor: Amazon and
    TikTok Shop join Store sales only when Brand settings counts them), so the sentence stays true when it changes.
    inc: await merChannelsFor(brand) -> 'Store MER is online store sales over ad spend on every platform.' */
export function merRuleText(inc = []) {
  const NAMES = { amazon: 'Amazon', tiktok_shop: 'TikTok Shop' };
  const add = (inc || []).map(k => NAMES[k]).filter(Boolean);
  return 'Store MER is online store sales' + (add.length ? ' plus ' + add.join(' and ') + ' sales' : '') + ' over ad spend on every platform.';
}

/** Sale recaps (audit 12-06): one row per sale that ran, from plan/model.js ranSales + metrics.js eventResults.
    [{ event, result }] -> [{ id, name, from, to, sales, spend, mer, note }]. A number that did not come back is null
    (the table prints a dash), never a $0; a sale still partly to come says "Numbers through yesterday"; sales that
    shared days name each other. */
export function recapRows(list = []) {
  const v = m => (m && m.value != null && isFinite(m.value) ? +m.value : null);
  return (list || []).filter(x => x && x.event).map(({ event: e, result: r }, i) => {
    const notes = [];
    if (r && r.state === 'error') notes.push('Numbers did not load' + (r.stateNote ? ': ' + r.stateNote : ''));
    if (r && r.clipped) notes.push('Numbers through yesterday');
    if (e.overlaps && e.overlaps.length) notes.push('Shared days with ' + e.overlaps.join(', '));
    return { id: e.key || e.id || 'r' + i, name: e.name || 'Sale', from: e.start, to: e.end || e.start,
      sales: v(r && r.sales), spend: v(r && r.spend), mer: v(r && r.mer), note: notes.join('. ') };
  });
}
