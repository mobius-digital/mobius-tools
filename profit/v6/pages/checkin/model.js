/* Buying check-in: the pure half (no DOM, runs in node). The worker (account-health buyingcheckin.js) does the reads
   and the budget math; this file words it, decides what may be tapped, and holds the one guard the page adds on top
   of the Buyer list: an ad or set only comes off once it is at its line. Every number comes from the worker; a number
   it could not read is null and prints as a dash. */

export const DASH = '-';
const n = v => (v == null || v === '' || !isFinite(+v) ? null : +v);
export const money = v => { v = n(v); if (v == null) return DASH; const a = Math.abs(v); const s = a >= 10000 ? (a / 1000).toFixed(1) + 'K' : Math.round(a).toLocaleString('en-US'); return (v < 0 ? '-$' : '$') + s; };
export const cents = v => (n(v) == null ? DASH : '$' + n(v).toFixed(2));
export const xx = v => (n(v) == null ? DASH : n(v).toFixed(2) + 'x');
export const pct = (v, d = 1) => (n(v) == null ? DASH : (n(v) * 100).toFixed(d) + '%');
export const int = v => (n(v) == null ? DASH : Math.round(n(v)).toLocaleString('en-US'));
const usd = v => '$' + Math.round(v).toLocaleString('en-US');

/** am before noon Central, pm after. */
export const slotHalf = (now = Date.now()) => (+new Date(now).toLocaleString('en-US', { timeZone: 'America/Chicago', hour: 'numeric', hourCycle: 'h23' }) < 12 ? 'am' : 'pm');
export const slotFor = (today, half) => `${today}:${half === 'pm' ? 'pm' : 'am'}`;

/** One funnel tile's value as words. */
export function stepValue(s) {
  if (!s || s.value == null) return DASH;
  switch (s.key) {
    case 'cpm': case 'cpp': return cents(s.value).replace(/\.\d\d$/, m => (s.value >= 100 ? '' : m));
    case 'freq': return n(s.value).toFixed(2);
    case 'ctr': return pct(s.value, 2);
    case 'roas': return xx(s.value);
    default: return int(s.value);
  }
}
/** The small line under a tile: the step's rate, or why there is no number. */
export function stepNote(s, notWired = []) {
  if (!s) return '';
  if (notWired.includes(s.key)) return 'Not wired';
  if (s.value == null) return s.src === 'tw' ? 'No Triple Whale' : 'Not read';
  if (s.rate != null) return pct(s.rate) + ' ' + (s.rateLabel || '');
  if (s.key === 'freq') return 'a day, average';
  return '';
}

/** The hero's one line: where the store stands and what that allows today. */
export function heroSay(hero, moves = []) {
  const mer = n(hero && hero.mer), floor = n(hero && hero.floor);
  const cuts = moves.filter(m => m.kind === 'cut' && m.yes).length, raises = moves.filter(m => m.kind === 'raise' && m.yes).length;
  const tail = [cuts ? `${cuts} ${cuts === 1 ? 'budget is' : 'budgets are'} over 1.3x the goal cost` : null, raises ? `${raises} can take more money` : null].filter(Boolean).join(', ');
  if (mer == null) return 'Store MER is not read for this brand, so no raises until it is.' + (tail ? ' ' + cap(tail) + '.' : '');
  if (floor == null) return `Store MER ${xx(mer)} with no floor set. Set the goal ROAS in Brand settings.`;
  if (mer < floor) return `Under the ${xx(floor)} floor. No raises today.` + (cuts ? ` Cut what is over goal: ${cuts} to look at.` : ' Clean up what is not working.');
  return `Over the ${xx(floor)} floor.` + (tail ? ' ' + cap(tail) + '.' : ' Nothing needs a budget move.');
}
const cap = s => (s ? s[0].toUpperCase() + s.slice(1) : s);

/** The afternoon check-in is for safety: raises wait for the morning; cuts and holds stay as the worker made them. */
export function slotView(moves, half) {
  return (moves || []).map(m => (half === 'pm' && m.kind === 'raise' && m.yes ? { ...m, yes: false, wait: 'Raises happen at the morning check-in.' } : m));
}

/** The one line of what to do on a budget move: "Raise Holiday | CBO $300 to $375". */
export function moveTitle(m) {
  const verb = m.kind === 'raise' ? 'Raise' : m.kind === 'cut' ? 'Cut' : 'Hold';
  const name = m.name || 'this budget';
  if (m.kind === 'hold') return `${verb} ${name} at ${usd(m.from)}`;
  return `${verb} ${name} ${usd(m.from)} to ${usd(m.to)}`;
}

/** The new amount after Meta's live budget turns out to differ from the one the worker read: same share, same floor. */
export function nextAmount(m, liveFrom) {
  const from = n(liveFrom);
  if (!(from > 0) || from === m.from) return m.to;
  const share = Math.abs(m.to - m.from) / m.from || 0.25;
  if (m.kind === 'raise') return Math.round(from * (1 + share));
  const floor = Math.ceil(n(m.spentToday) || 0) + 1;
  return Math.min(from, Math.max(Math.round(from * (1 - share)), floor));
}

/** The row the shared Meta helpers (pages/ads/act-model.js bodyOf / clientLine) read, for one budget move. */
export function budgetRow(act, m) {
  return { act_id: act, do: 'budget', dir: m.kind === 'raise' ? 'up' : 'down', level: m.level, name: m.name,
    ...(m.level === 'adset' ? { adset_id: m.object } : { campaign_id: m.object }), why: m.why, kind: m.kind, object: m.object };
}

/* ---------- the off line, on the page side (the worker's offLine, the same rule) ---------- */
const PROSPECTING = /new people|prospect/i;
/** Off only once at the line: 2x goal cost spent and 3 days with no sale, or 3x goal spent at over 1.5x goal a sale.
    Never while its ROAS beats goal; never a New people / prospecting set for weak ROAS alone. */
export function offLine(x, g) {
  const G = n(g && g.goalCpa), R = n(g && g.goalRoas), spend = n(x && x.spend) || 0, sales = n(x && x.sales) || 0;
  if (!(G > 0)) return { ok: false, why: 'No goal cost per sale set.' };
  if (R > 0 && n(x.roas) != null && x.roas > R) return { ok: false, why: 'Its ROAS beats the goal.' };
  if (x.level !== 'ad' && (x.prospecting || PROSPECTING.test(x.name || ''))) return { ok: false, why: 'A New people set is never turned off for weak ROAS. It needs new ads.' };
  if (sales === 0 && spend >= 2 * G && (x.days == null || x.days >= 3)) return { ok: true, why: `${usd(spend)} with no sale (line: ${usd(2 * G)} and 3 days).` };
  if (sales > 0 && spend >= 3 * G && spend / sales > 1.5 * G) return { ok: true, why: `${usd(spend)} at ${usd(spend / sales)} a sale (line: ${usd(3 * G)} spent over ${usd(1.5 * G)} a sale).` };
  const left = sales === 0 ? 2 * G - spend : 3 * G - spend;
  return { ok: false, why: left > 0 ? `Not at its line yet: ${usd(left)} more spend before it is judged.` : 'Not at its line yet.' };
}

/** The Buyer list's calls this page shows under Ads on / off: turn off (guarded by the line) and turn back on. Budget
    calls are left out: the budget moves card covers budgets. -> [{ call, tag, title, why, yes }] */
export function onOffRows(calls, hero) {
  const g = { goalCpa: hero && hero.goal_cpa, goalRoas: hero && hero.goal_roas };
  const out = [];
  for (const c of calls || []) {
    const r = c.raw || {};
    if (c.expired || c.handsOff) continue;
    if (r.do === 'pause') {
      const line = offLine({ level: r.level || c.level, name: r.level === 'ad' ? r.adset : r.name, spend: r.spend, sales: r.results, roas: r.roas }, g);
      const set = r.level !== 'ad' && PROSPECTING.test(r.name || '');
      out.push({ call: c, tag: line.ok ? 'off' : 'hold', title: (line.ok ? 'Turn off ' : 'Keep ') + (r.name || c.objectName || 'this'), why: line.ok ? (r.why || line.why) : line.why + (set ? '' : ''), yes: line.ok, ad: r.level === 'ad' ? r.ad_id : null });
    } else if (r.do === 'resume') {
      out.push({ call: c, tag: 'on', title: 'Turn on ' + (r.name || c.objectName || 'this'), why: r.why || '', yes: true, ad: r.level === 'ad' ? r.ad_id : null });
    }
  }
  const rank = { off: 0, on: 1, hold: 2 };
  return out.sort((a, b) => rank[a.tag] - rank[b.tag]);
}

/** Every call for one brand in one list, the order Cole taps them: cuts and ads off first, then raises and ads on.
    Budget moves (the worker's) and the Buyer list's on / off calls together, so the page shows one list, not two
    cards. Anything that cannot be tapped (a hold, an ad not at its line, a raise in the afternoon) goes to `held`.
    -> { tap: [item], held: [item] }, item = { id, src: 'budget'|'call', kind, title, why, ad, move?, row? } */
export function callList(moves, rows, half) {
  const tap = [], held = [];
  for (const m of slotView(moves, half)) {
    const it = { id: m.id, src: 'budget', kind: m.kind, title: moveTitle(m), why: clean(m.wait ? m.wait + ' ' + (m.why || '') : m.why), ad: null, move: m };
    (m.yes ? tap : held).push(it);
  }
  for (const r of rows || []) {
    const c = r.call || {};
    const id = 'call:' + ((c.raw && c.raw.key) || c.id);
    const it = { id, src: 'call', kind: r.tag, title: r.title, why: clean(r.why), ad: r.ad || null, row: r };
    (r.yes ? tap : held).push(it);
  }
  const rank = { cut: 0, off: 1, raise: 2, on: 3, hold: 4 };
  tap.sort((a, b) => (rank[a.kind] ?? 5) - (rank[b.kind] ?? 5));
  return { tap, held };
}
/** The word over a call: what kind of change it is. */
export const kindWord = k => ({ cut: 'Budget cut', raise: 'Budget raise', off: 'Turn off', on: 'Turn on', hold: 'Not yet' })[k] || '';

/** "N to tap" on a brand chip: budget moves with a Yes still open, plus open on / off calls at their line. */
export function toTap(chip, rows) {
  const budget = Math.max(0, (n(chip && chip.budget_open) || 0) - (n(chip && chip.decided_budget) || 0));
  const calls = (rows || []).filter(r => r.yes && !(r.call && r.call.decided)).length;
  return budget + calls;
}

/** The four questions the research raised (Rules tab). Cole answers each Yes or No; nothing changes by itself. */
export const QUESTIONS = [
  { key: 'cbo_testing', q: 'Test inside the CBO on brands under $1K a day', why: 'Ben Radack: no ABO tests under $1K a day. One CBO, and the test is a second ad set in it. ABO tests stay for the bigger brands.' },
  { key: 'test_minimum', q: 'Let a NEW test set have a minimum for its first 3 to 4 days', why: 'Ben and Barry Hott do this. It comes off by itself after 4 days. Everything else stays "let it fight".' },
  { key: 'atc_in_cut', q: 'Add "add to cart rate vs the best ads" to the cut rule', why: 'Ben: weak carts and weak ROAS = off; strong carts and weak ROAS = keep. Needs the per ad funnel build.' },
  { key: 'mon_thu', q: 'Batch ad on / off calls to Monday and Thursday', why: 'Phil Kiel’s rhythm. Check-ins move budgets; clear test cut-offs still happen any day.' },
];

const DASHES = new RegExp('[' + String.fromCharCode(0x2013, 0x2014) + ']', 'g');
export const clean = s => String(s == null ? '' : s).replace(DASHES, ',');

/* ---------- the morning read (yesterday) and the afternoon read (today), 2026-12-09 rework ---------- */
/** "3d $62 · 7d $66": a number over the trend windows, for the line under a tile or cell. */
export function trend(d3, d7, key, fmt) {
  const v = w => (w && w[key] != null ? fmt(w[key]) : DASH);
  return `3d ${v(d3)} · 7d ${v(d7)}`;
}
/** good | bad | null against a goal. low = lower is better (cost per sale). */
export function goalTone(v, goal, low) {
  v = n(v); goal = n(goal);
  if (v == null || goal == null) return null;
  return low ? (v <= goal ? 'good' : 'bad') : (v >= goal ? 'good' : 'bad');
}
/** The morning's one line for a brand: yesterday against goal, with the week as the trend. */
export function daySay(day) {
  if (!day) return '';
  const y = day.ads && day.ads.y, w = day.ads && day.ads.d7, s = day.store && day.store.y, floor = n(day.floor), G = n(day.goal_cpa);
  if (!y) return 'No Meta spend yesterday.';
  const bits = [];
  if (s && s.mer != null && floor != null) bits.push(`Store MER ${xx(s.mer)} yesterday, ${s.mer >= floor ? 'over' : 'under'} the ${xx(floor)} floor`);
  if (y.cpa != null && G != null) bits.push(`Meta ${money(y.cpa)} a sale against the ${money(G)} goal`);
  else if (y.spend > 0 && !(y.sales > 0)) bits.push(`${money(y.spend)} on Meta with no Triple Whale sale yet`);
  if (w && w.cpa != null) bits.push(`${money(w.cpa)} over 7 days`);
  return bits.length ? bits.join('. ') + '.' : `${money(y.spend)} spent yesterday.`;
}
/** A row of the campaign tree: one window's numbers flattened onto the row, so the table sorts on them. */
const flat = r => {
  const y = r.y || {}, d3 = r.d3 || {}, d7 = r.d7 || {};
  return { id: r.level + ':' + r.id, oid: r.id, level: r.level, name: r.name, budget: r.budget ?? null, video: !!r.video,
    spend: y.spend ?? null, sales: y.sales ?? null, cpa: y.cpa ?? null, roas: y.roas ?? null, first: y.first ?? null, meta: y.meta_sales ?? null,
    ctr: y.ctr ?? null, cpm: y.cpm ?? null, freq: y.freq ?? null, hook: y.hook ?? null, hold: y.hold ?? null, atc: y.atc ?? null, checkouts: y.checkouts ?? null,
    cpa3: d3.cpa ?? null, cpa7: d7.cpa ?? null, spend7: d7.spend ?? null, roas7: d7.roas ?? null, tired: r.tired || null, wait: r.wait || null };
};
/** campaigns > ad sets > ads as treeTable7 rows. Pure. */
export function treeRows(campaigns) {
  return (campaigns || []).map(c => ({ ...flat(c), children: (c.sets || []).map(s => ({ ...flat(s), children: (s.ads || []).map(a => flat(a)) })) }));
}
/** Today so far against normal by this hour: [{ key, label, now, normal, vs }] for the four tiles. Pure. */
export function nowTiles(now) {
  if (!now) return [];
  const t = now.today_so_far || {}, b = now.normal_by_now || {}, v = now.vs || {};
  return [['revenue', 'Store revenue', money], ['orders', 'Orders', int], ['spend', 'Ad spend', money], ['mer', 'MER', xx]]
    .map(([key, label, f]) => ({ key, label, now: t[key] == null ? DASH : f(t[key]), normal: b[key] == null ? DASH : f(b[key]), vs: n(v[key]), raw: n(t[key]) }));
}
/** The afternoon's one line. */
export function nowSay(nw) {
  if (!nw || !nw.now) return 'Today is not read yet for this brand.';
  const bad = (nw.signs || []).filter(s => s.level === 'high' || s.level === 'med');
  const v = nw.now.vs || {}, share = n(nw.now.share_of_day);
  if (bad.length) return bad[0].text;
  if (v.revenue != null) return `Revenue is at ${Math.round(v.revenue * 100)}% of a normal day by this hour${share != null ? ` (${Math.round(share * 100)}% of a normal day's sales are usually in by now)` : ''}. Nothing looks broken.`;
  return 'Nothing looks broken so far today.';
}
export const pctShort = v => (n(v) == null ? DASH : Math.round(n(v) * 100) + '%');
