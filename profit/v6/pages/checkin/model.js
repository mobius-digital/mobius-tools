/* Buying check-in: the pure half (no DOM, runs in node). The worker (account-health buyingcalls.js, buyingcheckin.js)
   makes every call and every number; this file words them, works out the amounts when the person picks another
   percent, decides what a Yes sends and what "Yes, all" covers, colors a CPA against the goal line (a thin CPA is
   never colored), and keeps a campaign the worker could not read from ever looking fine. A number the worker could
   not read is null and prints as a dash. */

export const DASH = '-';
const n = v => (v == null || v === '' || !isFinite(+v) ? null : +v);
export const money = v => { v = n(v); if (v == null) return DASH; const a = Math.abs(v); const s = a >= 10000 ? (a / 1000).toFixed(1) + 'K' : Math.round(a).toLocaleString('en-US'); return (v < 0 ? '-$' : '$') + s; };
export const usd = v => { v = n(v); return v == null ? DASH : (v < 0 ? '-$' : '$') + Math.round(Math.abs(v)).toLocaleString('en-US'); };
export const cents = v => (n(v) == null ? DASH : '$' + n(v).toFixed(2));
export const xx = v => (n(v) == null ? DASH : n(v).toFixed(2) + 'x');
export const pct = (v, d = 1) => (n(v) == null ? DASH : (n(v) * 100).toFixed(d) + '%');
export const int = v => (n(v) == null ? DASH : Math.round(n(v)).toLocaleString('en-US'));
export const pctShort = v => (n(v) == null ? DASH : Math.round(n(v) * 100) + '%');
const plural = (k, one, many) => k + ' ' + (k === 1 ? one : many || one + 's');

const DASHES = new RegExp('[' + String.fromCharCode(0x2013, 0x2014) + ']', 'g');
export const clean = s => String(s == null ? '' : s).replace(DASHES, ',');

/** am before noon Central, pm after. */
export const slotHalf = (now = Date.now()) => (+new Date(now).toLocaleString('en-US', { timeZone: 'America/Chicago', hour: 'numeric', hourCycle: 'h23' }) < 12 ? 'am' : 'pm');
export const slotFor = (today, half) => `${today}:${half === 'pm' ? 'pm' : 'am'}`;

/* ---------- tones and pills ---------- */
/** The four pill tones the worker sends, as the page draws them: good, bad, look (needs a look, no color), quiet. */
export const TONES = ['good', 'look', 'bad', 'quiet'];
export const toneOf = t => (TONES.includes(t) ? t : 'quiet');

/** A campaign the worker could not read. It is never "fine": its pill is red and it has no Yes. */
export function isNoData(c) {
  if (!c) return true;
  if (c.pill && /^no data$/i.test(String(c.pill.text || ''))) return true;
  return !!(c.call && c.call.nodata);
}
/** The pill on a campaign or ad set row. No data is always bad, whatever tone came with it. */
export function pillOf(row) {
  if (!row) return { tone: 'bad', text: 'No data' };
  if (isNoData(row) && !row.sets) return { tone: 'bad', text: 'No data' };
  if (row.pill && /^no data$/i.test(String(row.pill.text || ''))) return { tone: 'bad', text: 'No data' };
  if (row.call && row.call.nodata) return { tone: 'bad', text: 'No data' };
  const p = row.pill || {};
  return { tone: toneOf(p.tone), text: clean(p.text || 'Nothing to do') };
}
/** fine = nothing to do and read. A No data campaign is never fine. */
export const isFine = c => !isNoData(c) && !(c && c.need);

/** A CPA cell against the goal line: good at or under it, bad over it, null (no color) when thin or not read. */
export function cpaTone(w, line) {
  const v = n(w && w.cpa), g = n(line);
  if (v == null || g == null || (w && w.thin)) return null;
  return v <= g ? 'good' : 'bad';
}
/** The MER strip's pill against the floor. */
export function merPill(mer, floor) {
  mer = n(mer); floor = n(floor);
  if (floor == null) return { tone: 'quiet', text: 'No floor set' };
  if (mer == null) return { tone: 'bad', text: 'Not read' };
  return mer >= floor ? { tone: 'good', text: `Above the ${xx(floor)} floor` } : { tone: 'bad', text: `Under the ${xx(floor)} floor` };
}

/* ---------- the header of the account list ---------- */
export function countLine(acc) {
  const k = n(acc && acc.need) || 0;
  if (!acc || !(acc.campaigns || []).length) return 'No live sales campaigns';
  return k ? `${plural(k, 'campaign')} ${k === 1 ? 'needs' : 'need'} a call` : 'Nothing needs a call';
}
/** What Yes to everything still open would move, in dollars a day (budget lines to minus from, an off takes its
    budget out). rows = [{ writes }] of lines that can still be tapped. null when nothing can. */
export function addsOf(rows) {
  let t = 0, any = false;
  for (const r of rows || []) for (const w of r.writes || []) { any = true; t += w.kind === 'budget' ? (n(w.to) || 0) - (n(w.from) || 0) : -(n(w.from) || 0); }
  return any ? Math.round(t) : null;
}
/** A card on a call's link: the worker sends { id, n, name }, older answers a bare number. */
export const cardOf = x => (x && typeof x === 'object' ? { id: x.id, label: [x.n, x.name].filter(v => v != null && v !== '').join(' ') || 'Card' } : { id: x, label: 'Card ' + x });
export function addsLine(adds) {
  adds = n(adds);
  if (adds == null || adds === 0) return null;
  return adds > 0 ? `Yes to all adds ${usd(adds)} a day.` : `Yes to all takes ${usd(-adds)} a day out.`;
}
/** True when the brand has no goal (the engine then makes no calls). */
export function noGoal(d) { return !!(d && d.goal && !(n(d.goal.goal) > 0)); }
/** The brand.save body for a goal set on the check-in, or { error } said plainly. Cost per sale is required; ROAS
 *  defaults to the agency's 2.5. */
export function goalBody(act, cpa, roas) {
  const c = n(cpa), r = roas === '' || roas == null ? 2.5 : n(roas);
  if (!(c > 0)) return { error: 'Type the goal cost per sale in dollars.' };
  if (!(r > 0) || r > 20) return { error: 'ROAS must be a number like 2.5.' };
  return { act, target_cpa: Math.round(c * 100) / 100, target_roas: Math.round(r * 100) / 100 };
}
export function goalWords(goal) {
  if (!goal) return null;
  if (n(goal.cpa_line) != null) return `CPA goal ${usd(goal.cpa_line)}.`;
  return goal.says ? clean(goal.says) + '.' : null;
}

/* ---------- a row's numbers ---------- */
/** The phone line under the name: "$1,490 a day. Spent $1,299, 36 sales, CPA $36". */
export function phoneLine(r) {
  if (!r) return '';
  const y = r.y || {}, bits = [];
  const budget = n(r.budget) != null ? usd(r.budget) + ' a day.' : null;
  if (n(y.spend) != null) bits.push('Spent ' + usd(y.spend));
  if (n(y.sales) != null) bits.push(plural(Math.round(y.sales), 'sale'));
  if (n(y.cpa) != null) bits.push('CPA ' + usd(y.cpa));
  const more = [['3 days', r.d3], ['7 days', r.d7]].filter(([, w]) => w && n(w.cpa) != null).map(([l, w]) => `${l} ${usd(w.cpa)}`).join(', ');
  return [budget, bits.join(', ') + (bits.length ? '.' : ''), more ? 'CPA ' + more + '.' : null].filter(Boolean).join(' ');
}
/** "Justin changed this 18 hours ago" next to a Yes, and the flag at 3+ changes in 2 days. */
export function changedLine(changed, count2d) {
  if (!changed || !changed.who) return null;
  const hrs = n(changed.hours_ago);
  const when = hrs == null ? 'recently' : hrs < 1 ? 'less than an hour ago' : hrs < 48 ? plural(Math.round(hrs), 'hour') + ' ago' : plural(Math.round(hrs / 24), 'day') + ' ago';
  return { text: clean(`${changed.who} changed this ${when}${changed.via ? ' in ' + changed.via : ''}${changed.text ? ': ' + changed.text : ''}`), flag: (n(count2d) || 0) >= 3 ? `${count2d} changes in 2 days` : null };
}

/** Since the last change (worker sinceOf) and how much of its budget it spent (worker paceOf): the plain lines a
    buyer reads before touching the budget again. A set's lines carry its name. -> [{ text, thin }] */
export function sinceLines(c) {
  const out = [];
  const add = (r, who) => {
    const s = r && r.changed && r.changed.since, p = r && r.pace_read;
    if (s && s.text) out.push({ text: clean((who ? who + ': ' : '') + s.text), thin: !!s.thin });
    if (p && p.text) out.push({ text: clean((who ? who + ': ' : '') + p.text), thin: false });
  };
  add(c, null);
  for (const s of (c && c.sets) || []) add(s, s.name);
  return out.slice(0, 4);
}

/* ---------- the call: amounts, lines, what a Yes sends ---------- */
export const round5 = x => Math.round(x / 5) * 5;
/** The new budget for a raise at pct percent: rounded to $5. */
export const raiseTo = (from, p) => round5(from * (1 + p / 100));
/** Why one line cannot be tapped now: a cut under today's spend waits for midnight, a raise waits for the morning
    (resets to the floors can go any time). -> 'At midnight' | 'Waits' | null */
export const lineWaits = (w, call, half) => (!w ? null : w.late ? 'At midnight' : (w.wait || (half === 'pm' && isRaiseWrite(w) && !(call && call.kind === 'restructure'))) ? 'Waits' : null);
export const isRaiseWrite = w => !!w && w.kind === 'budget' && n(w.to) != null && n(w.from) != null && w.to > w.from;
/** A call carries the How much picker when it is a raise and has budget lines that go up. */
export const hasPicker = call => !!call && call.kind === 'raise' && (call.writes || []).some(isRaiseWrite);
/** The percent the worker picked (Holiday $935 to $1,120 = 20). */
export function basePct(call) {
  const w = (call && call.writes || []).find(isRaiseWrite);
  return w ? Math.round((w.to / w.from - 1) * 100) : 20;
}
/** Every line at the picked percent: raises move, cuts and offs stay as the worker made them. */
export function scaled(call, p) {
  const ws = (call && call.writes) || [];
  if (!hasPicker(call) || p == null || !(p > 0)) return ws.map(w => ({ ...w }));
  return ws.map(w => (isRaiseWrite(w) ? { ...w, to: raiseTo(w.from, p), big: p > 50 } : { ...w }));
}
/** Over 50% in one step asks twice. */
export const isBigPct = p => n(p) != null && p > 50;
/** "Yes, all" covers every write that is not a suggestion. */
export const yesAll = writes => (writes || []).filter(w => !w.suggest);
export const yesAllLabel = k => (k > 1 ? `Yes, all ${k}` : 'Yes');
const LEVEL_PL = { adset: ['ad set', 'ad sets'], ad: ['ad', 'ads'], campaign: ['campaign', 'campaigns'] };
/** The strip's headline. A raise is rebuilt from the lines at the picked percent; anything else is the worker's line. */
export function headline(call, p) {
  if (!call) return '';
  if (!hasPicker(call) || p == null) return clean(call.line || '');
  const ws = scaled(call, p).filter(w => isRaiseWrite(w));
  const from = ws.reduce((t, w) => t + w.from, 0), to = ws.reduce((t, w) => t + w.to, 0);
  const lv = LEVEL_PL[ws[0].level] || LEVEL_PL.adset;
  const what = ws.length === 1 ? (ws[0].level === 'campaign' ? 'the campaign' : ws[0].name || lv[0]) : `${ws.length} ${lv[1]}`;
  return `Raise ${what} ${Math.round(p)}%: ${usd(from)} to ${usd(to)}`;
}
/** What changes on one line: name, old to new, the note, and whether it is a cut. */
export function writeLine(w) {
  const off = w.kind === 'pause';
  const cut = off || (w.kind === 'budget' && n(w.to) != null && n(w.from) != null && w.to < w.from);
  return { name: clean(w.name || 'This one'), from: off ? null : usd(w.from), to: off ? 'Off' : usd(w.to), note: clean(w.note || ''), cut, off, suggest: !!w.suggest };
}
/** The move id a Yes is filed under (checkin.decide). */
export const moveId = w => (w.kind === 'pause' ? 'w:pause:' : 'w:budget:') + w.object;
/** The body meta.check and meta.write carry for one line at its amount. */
export function bodyFor(act, w, amount, reason) {
  const b = { act, kind: w.kind === 'pause' ? 'pause' : 'budget', level: w.level || 'adset', object: String(w.object), reason: clean(reason || w.note || '').slice(0, 280) };
  if (b.kind === 'budget') b.amount = amount != null ? amount : w.to;
  return b;
}
/** The plain sentence the client reads on their Updates page. No names, no internal words. */
export function clientWhy(w, amount) {
  const lv = w.level === 'campaign' ? 'a campaign' : w.level === 'ad' ? 'an ad' : 'an ad set';
  if (w.kind === 'pause') return `We turned off ${lv} that was spending without enough sales, so the money goes to the ads that sell.`;
  const to = amount != null ? amount : w.to;
  return to < w.from ? `We lowered the budget on ${lv} that cost more per sale than the goal.` : `We raised the budget on ${lv} that is selling under the goal cost.`;
}
/** After the check: Meta holds another budget than the worker read. Same share again; a cut never under today's spend. */
export function nextAmount(m, liveFrom) {
  const from = n(liveFrom);
  if (!(from > 0) || from === m.from) return m.to;
  const share = Math.abs(m.to - m.from) / m.from || 0.2;
  if (m.to > m.from) return round5(from * (1 + share));
  return Math.min(from, Math.max(Math.round(from * (1 - share)), cutFloor(m.spent_today ?? m.spentToday)));
}
/** A budget cut never goes under what the campaign already spent today (it would stop for the night). */
export const cutFloor = spent => Math.ceil(n(spent) || 0) + 1;
export function safeCut(w) {
  if (w.kind !== 'budget' || !(w.to < w.from)) return w.to;
  return Math.min(w.from, Math.max(w.to, cutFloor(w.spent_today)));
}

/** "This call is on:" in words. */
export function callOn(call, camp) {
  const ws = (call && call.writes) || [];
  const type = (camp && camp.type) || (call && call.campaign && call.campaign.type);
  if (ws.length && ws.every(w => w.level === 'ad')) return ws.length === 1 ? `1 ad${ws[0].adset ? ' in ' + clean(ws[0].adset) : ''}` : `${ws.length} ads`;
  if (ws.length && ws.every(w => w.level === 'campaign')) return 'the whole campaign. One budget for all its ad sets';
  if (type === 'CBO') return 'the whole campaign. One budget for all its ad sets';
  const k = ws.filter(w => w.level === 'adset').length || ((camp && camp.sets) || []).length;
  return `${plural(k, 'ad set')}. Each ad set has its own budget`;
}

/** The strip under a campaign row: what it shows and which buttons. half = 'am' | 'pm'.
    -> { mode: 'nodata'|'none'|'call', line, yes (a real Meta write can be tapped), wait, held, link, gotit } */
export function stripOf(camp, half, p) {
  if (isNoData(camp)) return { mode: 'nodata', line: clean(camp && camp.none) || 'No data. This campaign could not be read, so there is no call. Check it in Ads Manager.', yes: false };
  const call = camp.call;
  if (!call || call.kind === 'none') return { mode: 'none', line: clean(camp.none || 'Nothing to do.'), yes: false };
  const all = yesAll(scaled(call, p));
  /* in the afternoon a raise waits for the morning; the cuts and offs in the same call can still be tapped */
  const raises = all.filter(w => lineWaits(w, call, half));
  const real = all.filter(w => !raises.includes(w));
  const wait = call.wait ? clean(call.wait) : raises.some(w => !w.late) ? 'Raises wait for the morning check-in.' : null;
  const held = call.held ? clean(call.held) : null;
  const yes = !!(real.length && call.yes !== false && !held);
  return { mode: 'call', line: headline(call, p), yes, wait, held, link: call.link || null, writes: real,
    gotit: !all.length && !(call.writes || []).length && !call.link, yesLabel: yesAllLabel(real.length), count: real.length };
}

/* ---------- the account list: search, sort, filter ---------- */
export function sortCampaigns(list, by = 'need') {
  const s = v => n(v) == null ? -1 : +v;
  const out = [...(list || [])];
  if (by === 'spend') return out.sort((a, b) => s(b.y && b.y.spend) - s(a.y && a.y.spend));
  if (by === 'cpa') return out.sort((a, b) => s(b.d7 && b.d7.cpa) - s(a.d7 && a.d7.cpa));
  return out.sort((a, b) => (b.need ? 1 : 0) - (a.need ? 1 : 0) || (isNoData(b) ? 1 : 0) - (isNoData(a) ? 1 : 0) || s(b.y && b.y.spend) - s(a.y && a.y.spend));
}
export function filterCampaigns(list, { q = '', need = false } = {}) {
  const t = String(q || '').trim().toLowerCase();
  return (list || []).filter(c => (!need || c.need || isNoData(c)) && (!t || String(c.name || '').toLowerCase().includes(t)));
}
export const SEARCH_AT = 10;

/** Ads Manager with this campaign picked: act= takes the digits of the ad account. */
export function adsManagerUrl(metaAct, id) {
  const digits = String(metaAct || '').replace(/\D/g, '');
  if (!digits || !id) return null;
  return `https://adsmanager.facebook.com/adsmanager/manage/campaigns?act=${digits}&selected_campaign_ids=${encodeURIComponent(id)}`;
}

/** Ads Manager with one ad picked. */
export function adsManagerAdUrl(metaAct, adId) {
  const digits = String(metaAct || '').replace(/\D/g, '');
  if (!digits || !adId) return null;
  return `https://adsmanager.facebook.com/adsmanager/manage/ads?act=${digits}&selected_ad_ids=${encodeURIComponent(adId)}`;
}
/** The production card a launch row or a brief link opens (Creative > Production with that card open). */
export const cardHref = (slug, id) => `#/brand/${encodeURIComponent(slug || 'all')}/creative/production?card=${encodeURIComponent(id)}`;
/** What a Yes made reads afterward on its line. */
export const appliedLine = d => (d && d.decision === 'yes' ? 'Applied' + (d.note ? ': ' + clean(d.note) : '') : null);

/* ---------- See why: the funnel steps, the chart, the ads ---------- */
/** Values in rates are shares (0.0124 is 1.24%). */
export function stepValue(unit, v) {
  v = n(v);
  if (v == null) return DASH;
  switch (unit) {
    case 'money': return usd(v);
    case 'money2': return cents(v);
    case 'x': return v.toFixed(2) + 'x';
    case 'pct': return pct(v, 1);
    case 'pct2': return pct(v, 2);
    case 'num2': return v.toFixed(2);
    default: return int(v);
  }
}
/** The day key each step reads in part=camp days. */
export const DAY_KEY = { spend: 'spend', cpm: 'cpm', freq: 'freq', ctr: 'ctr', atc: 'atc_rate', co: 'co_rate', cvr: 'cvr', cpa: 'cpa' };
export const STEP_ORDER = ['spend', 'cpm', 'freq', 'ctr', 'atc', 'co', 'cvr', 'cpa'];
export const CHART_FORMAT = { money: 'money', money2: 'money_precise', x: 'ratio', pct: 'pct', pct2: 'pct', num2: 'num' };
/** The chart's points for one step, its whole life. A day with no value stays a gap. */
export function series(days, key) {
  const k = DAY_KEY[key] || key;
  return (days || []).map(d => ({ date: d.date, value: n(d[k]) }));
}
/** Steps in the funnel order, whatever order they came in. */
export const orderSteps = steps => STEP_ORDER.map(k => (steps || []).find(s => s.key === k)).filter(Boolean);
/** The ads list: sort by spend, sales or CPA (high first; no CPA last). */
export function sortAds(all, key = 'spend') {
  const s = v => n(v) == null ? -Infinity : +v;
  return [...(all || [])].sort((a, b) => s(b[key]) - s(a[key]));
}
/** An ad's funnel past the click, Meta pixel counts (Cole 12-15: where does this ad's funnel break). null when the
    read carries none. The sales beside it stay Triple Whale. */
export function funnelText(ad) {
  if (!ad || (n(ad.atc) == null && n(ad.checkouts) == null)) return null;
  const co = n(ad.checkouts) || 0;
  const sh = (x, b) => { const t = shareText(x, b); return t && !thinBase(b) ? ` (${t})` : ''; };
  return `${int(ad.atc)} ATC${sh(ad.atc, ad.clicks)}, ${int(co)} ${Math.round(co) === 1 ? 'checkout' : 'checkouts'}${sh(co, ad.atc)}`;
}
/** The same two steps as parts, so a card and a phone row draw the share one way (count, then a small muted share):
    [{ label: 'ATC', value, share, of }, { label: 'Checkouts', ... }]. null when the read carries none. */
export function funnelSteps(ad, norms) {
  if (!ad || (n(ad.atc) == null && n(ad.checkouts) == null)) return null;
  const st = (key, label, v, b, of, short) => {
    const share = thinBase(b) ? null : shareText(v, b), norm = norms && norms[key];
    return { label, value: n(v) || 0, share, of, short, low: !!(share && norm != null && n(v) / n(b) < norm * LOW_SHARE) };
  };
  return [st('atc', 'ATC', ad.atc, ad.clicks, 'of link clicks', 'of link clicks'), st('checkouts', 'Checkouts', ad.checkouts, ad.atc, 'of ATC', 'of ATC')];
}
/** A step is low when its share is under this part of the campaign's typical share: where the funnel breaks. */
export const LOW_SHARE = 0.6;
/** The campaign's typical share per step: the median over ads whose base is 10 or more. null with under 3 such ads. */
export function funnelNorms(ads) {
  const med = xs => { if (xs.length < 3) return null; const s = xs.slice().sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
  const of = (k, b) => med((ads || []).filter(a => !thinBase(a[b]) && n(a[k]) != null).map(a => n(a[k]) / n(a[b])));
  return { atc: of('atc', 'clicks'), checkouts: of('checkouts', 'atc') };
}
/** CVR on an ad row: Triple Whale sales per Meta link click. No sale on under 100 clicks is too few to read: a dash. */
export function cvrText(ad) {
  const c = n(ad && ad.clicks), s = n(ad && ad.sales), v = n(ad && ad.cvr);
  if (v == null || (!s && (c == null || c < 100))) return DASH;
  return (v * 100).toFixed(1) + '%';
}
/** A step's share of the step before it, one decimal: "9.0%". null when the base is 0 or missing. */
export const shareText = (a, b) => (!(n(a) > 0) || !(n(b) > 0) ? null : (n(a) / n(b) * 100).toFixed(1) + '%');
/** A share on a base under 10 is thin: shown, but quiet like a thin CPA. */
export const thinBase = b => !(n(b) >= 10);
/** The three bars on an ad card: first click, last click, Meta's own count, against the biggest in the list. */
export function adBars(ad, max) {
  const m = Math.max(1, n(max) || 1);
  return [['First click', ad.first], ['Last click', ad.last], ['Meta sales', ad.meta]].map(([label, v]) => ({ label, value: n(v), share: n(v) == null ? 0 : Math.min(1, n(v) / m) }));
}
export const adsMax = top => Math.max(1, ...(top || []).flatMap(a => [a.first, a.last, a.meta].map(n).filter(v => v != null)));
/** Top ads grouped by their ad set, in the order the sets first show up. */
export function byAdSet(top) {
  const out = [];
  for (const a of top || []) { let g = out.find(x => x.name === a.adset); if (!g) out.push(g = { name: a.adset || 'Ad set', ads: [] }); g.ads.push(a); }
  return out;
}

/* ---------- launching, creative, channels, changes, score ---------- */
export const STAGE_TONE = { Ready: 'good', Scheduled: 'good', Review: 'look', Making: 'quiet', Brief: 'quiet' };
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export function shortDay(ymd) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(ymd || '');
  return m ? MON[+m[2] - 1] + ' ' + +m[3] : '';
}
export function dueText(row, today) {
  if (!row || !row.due) return null;
  if (today && row.due === today) return 'today' + (row.late ? ', late' : '');
  return shortDay(row.due) + (row.late ? ', late' : '');
}
export const launchBody = (act, card, patch) => ({ act, card: String(card), ...patch });

/* ---------- step 2: launch from the page (2026-12-17) ---------- */
/** Ready to launch: Ready cards and cards with ads waiting for their time. The rest are still being made. */
export const isReadyRow = r => !!r && (r.stage === 'Ready' || r.can_launch || !!r.waiting);
/** The ads ticked when a batch opens: approved (the prep only lists approved), copy in the brief, not live yet. */
export const preTicked = ads => (ads || []).filter(a => !(a.missing || []).length && !(a.launched || []).some(l => !/ARCHIVED|DELETED/.test(l.eff_status || ''))).map(a => a.file_id);
/** Next midnight on this computer's clock, as ISO. */
/** Central wall clock now, 'YYYY-MM-DDTHH:MM' (launch times are Central on the server and on the page). */
export function centralNow(now = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(now).map(x => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}
/** 'Fri, Dec 18, 9:00 AM CT' from a Central wall time. */
export function centralText(local) {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(String(local || ''));
  if (!m) return '';
  return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5])).toLocaleString('en-US', { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + ' CT';
}
/** 'tonight' -> the next 12:00 AM Central as wall time. */
export function tonightLocal(now = new Date()) {
  const d = centralNow(now).slice(0, 10), t = new Date(Date.parse(d + 'T12:00:00Z') + 864e5).toISOString().slice(0, 10);
  return t + 'T00:00';
}
/** Where a batch goes by default: the card's own pick when live, else the launch prep's suggestion when live, else none. */
export function defaultSet(row, prep, targets) {
  const live = new Set((targets || []).map(t => String(t.adset_id)));
  if (row && row.goes && !row.goes.guessed && row.goes.adset_id && live.has(String(row.goes.adset_id))) return { id: String(row.goes.adset_id), why: 'Picked on the card.' };
  if (prep && prep.suggested && live.has(String(prep.suggested))) return { id: String(prep.suggested), why: clean(prep.why || '') };
  if (row && row.goes && row.goes.adset_id && live.has(String(row.goes.adset_id))) return { id: String(row.goes.adset_id), why: clean(row.goes.why || '') };
  return { id: '', why: '' };
}
/** The body of checkin.go, or { error } said plainly. when = 'now' | 'tonight' | 'pick' */
export function goBody(act, card, adset, files, when, picked, now = new Date()) {
  if (!adset) return { error: 'Pick the ad set.' };
  if (!(files || []).length) return { error: 'Tick at least one ad.' };
  if ((files || []).length > 12) return { error: 'Up to 12 ads in one go. Untick some.' };
  if (when === 'pick') {
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(String(picked || ''))) return { error: 'Pick a day and time.' };
    if (String(picked) <= centralNow(now)) return { error: 'That time has passed. Pick a later one, or Launch now.' };
  }
  const body = { act, card: String(card), adset_id: String(adset), file_ids: [...files], when: when === 'tonight' ? 'tonight' : when === 'pick' ? 'at' : 'now' };
  if (when === 'pick') body.at_local = String(picked);
  return body;
}
/** The time a body goes on, for the confirm sheet. */
export function goWhenText(body, now = new Date()) { return body.when === 'tonight' ? centralText(tonightLocal(now)) : body.when === 'at' ? centralText(body.at_local) : ''; }
/** The button's words: 'Launch 6 ads now', 'Schedule 6 ads'. */
export const goLabel = (n, when) => (when === 'now' ? `Launch ${n === 1 ? '1 ad' : n + ' ads'} now` : `Schedule ${n === 1 ? '1 ad' : n + ' ads'}`);
export const briefBody = (act, key, answer) => ({ act, key, answer: answer === 'make' ? 'make' : 'no' });
/** A creative row: a state means it is in the works (no button). */
export const creativeState = x => (x && x.state ? clean(x.state) : null);
export function cellText(c) {
  if (!c) return DASH;
  return c.unit === 'money' ? usd(c.value) : int(c.value);
}
/** "Dec 10, 1:07pm, Cole in Ads Manager" in Central time. */
export function whenWho(at, who, via) {
  const t = Date.parse(at || '');
  let when = '';
  if (isFinite(t)) {
    const d = new Date(t);
    const md = d.toLocaleString('en-US', { timeZone: 'America/Chicago', month: 'short', day: 'numeric' });
    const tm = d.toLocaleString('en-US', { timeZone: 'America/Chicago', hour: 'numeric', minute: '2-digit' }).replace(/\s/g, '').toLowerCase();
    when = md + ', ' + tm;
  }
  return clean([when, who ? who + (via ? ' in ' + via : '') : null].filter(Boolean).join(', '));
}
export const SCORE = { worked: ['good', 'Worked'], did_not: ['bad', 'Did not'], too_early: ['quiet', 'Too early'], undone: ['quiet', 'Undone'] };
export const scoreOf = r => SCORE[r] || ['quiet', 'Too early'];

/* ---------- today so far (the afternoon) ---------- */
export function nowTiles(now) {
  if (!now) return [];
  const t = now.today_so_far || {}, b = now.normal_by_now || {}, v = now.vs || {};
  const tiles = [['revenue', 'Revenue', money], ['orders', 'Orders', int], ['spend', 'Ad spend', money], ['mer', 'MER', xx]]
    .map(([key, label, f]) => ({ key, label, now: t[key] == null ? DASH : f(t[key]), normal: b[key] == null ? DASH : f(b[key]), vs: n(v[key]), raw: n(t[key]) }));
  return tiles.concat(siteTiles(now.site));
}
/** Sessions and Add to carts (Google Analytics, walk step 5): the same shape as the rows above, "Not read" when the site
    read came back without the number. No site read at all = no rows. */
export const NOT_READ = 'Not read';
/** The one source line under the tiles: where sessions and add to carts come from, or why they are not read. */
export function siteLine(site) {
  if (!site) return '';
  const read = n((site.sessions || {}).now) != null;
  if (!read) return clean(site.note || 'Sessions and add to carts are not read for this brand.');
  return site.atc_basis === 'events' ? 'Sessions and add to carts from Google Analytics. Add to carts count every click.'
    : 'Sessions and add to carts from Google Analytics. Add to carts count visits that added to cart.';
}
export function siteTiles(site) {
  if (!site) return [];
  return [['sessions', 'Sessions'], ['add_to_carts', 'Add to carts']].map(([key, label]) => {
    const m = site[key] || {};
    return { key, label, now: n(m.now) == null ? NOT_READ : int(m.now), normal: n(m.normal_by_now) == null ? DASH : int(m.normal_by_now), vs: n(m.vs), raw: n(m.now) };
  });
}
export function nowSay(nw) {
  if (!nw || !nw.now) return 'Today is not read yet for this brand.';
  const bad = (nw.signs || []).filter(s => s.level === 'high' || s.level === 'med');
  const v = nw.now.vs || {};
  if (bad.length) return clean(bad[0].text);
  if (v.revenue != null) return `Revenue is at ${Math.round(v.revenue * 100)}% of a normal day by this hour. Nothing looks broken.`;
  return 'Nothing looks broken so far today.';
}

/* ---------- the rules tab: what the engine does, short ---------- */
export const RULES = [
  ['Order', 'Raise first, then fix, then cut. What can take more money comes first.'],
  ['A step', 'A raise or a cut is 20% and at least $20. No tiny moves.'],
  ['MER floor', 'Under the floor a raise still shows, marked Your call. The floor is a note, not a block.'],
  ['New drops', 'A new drop is never cut for its cost a sale. Its budget stays and the call is new ads. Every other campaign is read like any other: no call until it has spent 2x the goal cost of a sale.'],
  ['New people', 'A New people budget is never cut. It gets new ads.'],
  ['Creators', 'Small creator sets reset to the floors: the pool $50 a day, a creator $50.'],
  ['A cut', 'Needs first click weak too. An ad that opens sales for others keeps its money.'],
  ['Afternoon', 'Raises wait for the morning. A cut never goes under what it already spent today.'],
];
export const QUESTIONS = [
  { key: 'cbo_testing', q: 'Test inside the CBO on brands under $1K a day', why: 'Ben Radack: no ABO tests under $1K a day. One CBO, and the test is a second ad set in it. ABO tests stay for the bigger brands.' },
  { key: 'test_minimum', q: 'Let a NEW test set have a minimum for its first 3 to 4 days', why: 'Ben and Barry Hott do this. It comes off by itself after 4 days. Everything else stays "let it fight".' },
  { key: 'atc_in_cut', q: 'Add "ATC rate vs the best ads" to the cut rule', why: 'Ben: weak carts and weak ROAS = off; strong carts and weak ROAS = keep. Needs the per ad funnel build.' },
  { key: 'mon_thu', q: 'Batch ad on / off calls to Monday and Thursday', why: 'Phil Kiel’s rhythm. Check-ins move budgets; clear test cut-offs still happen any day.' },
];

/** Bad day or a trend? (Cole 12-15: Bonk crushed it for days, dipped one day; is it worth waiting?) The facts to
    judge a one-off from the campaign's own windows and the store: yesterday's CPA against 3 and 7 days, whether
    spend moved, and the store MER the same way. Data only, never a verdict. -> string | null */
export function oneOffRead(c, store) {
  const y = c && c.y, d3 = c && c.d3, d7 = c && c.d7;
  if (!y || !d7 || !(n(d7.spend) > 0) || n(y.spend) == null) return null;
  const avg = n(d7.spend) / 7, sp = n(y.spend);
  const parts = [];
  if (n(y.cpa) != null && n(d7.cpa) != null) parts.push(`CPA yesterday ${usd(y.cpa)}, 3 days ${usd(d3 && d3.cpa)}, 7 days ${usd(d7.cpa)}.`);
  else if (n(y.sales) === 0 && n(d7.sales) > 0) parts.push(`No sales yesterday on ${usd(sp)}; 7 days ${usd(d7.cpa)} a sale.`);
  if (avg > 0) {
    const move = sp / avg - 1;
    parts.push(Math.abs(move) < 0.15 ? `Spend was normal (${usd(sp)} vs ${usd(avg)} a day).`
      : `Spend was ${Math.round(Math.abs(move) * 100)}% ${move > 0 ? 'above' : 'under'} its normal day (${usd(sp)} vs ${usd(avg)}).`);
  }
  const s = store || {};
  if (s.y && s.d7 && n(s.y.mer) != null && n(s.d7.mer) != null) parts.push(`Store MER ${xx(s.y.mer)} yesterday vs ${xx(s.d7.mer)} over 7 days.`);
  const worse = n(y.cpa) != null && n(d3 && d3.cpa) != null && n(d7.cpa) != null && n(y.cpa) > n(d7.cpa) * 1.25;
  const d3ok = worse && n(d3.cpa) <= n(d7.cpa) * 1.1;
  if (worse) parts.push(d3ok ? 'Only yesterday is off; the 3 days still match the week.' : 'The 3 days are off too, not just yesterday.');
  return parts.length ? parts.join(' ') : null;
}
