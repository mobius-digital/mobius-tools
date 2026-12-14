/* COLE'S MORNING DM (2026-12-01). Cole had no morning update once the Black Friday check-ins ended Nov 30: the 5am
 * "Your work today" DM is task counts, the morning line DM and the morning card are off, and the Daily Brief is the
 * client's message. This is HIS: one Slack DM at 5am Central, every day (Cole 2026-12-01: 5am, not 7am), "yesterday vs plan" for every active brand.
 *
 *   Top line   the agency total yesterday (online store sales, all ad spend, MER) and how many brands are behind plan.
 *   Monday     one more line with last week (Mon to Sun) for the agency, and each brand line ends with its week MER.
 *   Per brand  one line: online store sales, ad spend, MER vs the brand's goal MER, the month pace vs plan
 *              (on track / ahead by $X / behind by $X), then the one thing to look at (a broken day, else the
 *              biggest move against the brand's normal day), or nothing when nothing stands out.
 *   Last line  a link to v6 Home.
 *
 * Nothing new is computed here; every number is an existing read:
 *   MER         = online store sales / all ad spend (Cole, 2026-11-29). Online store = storesource.js storeDaily with
 *                 the web split (Shopify source_name 'web'); a brand whose split does not cover the day falls back to
 *                 its whole store and the line says "store" instead of "online". Spend = briefData's checked blended
 *                 spend (spendFor: Triple Whale's total, Meta's own figure put back when TW's Meta row drops out).
 *   Month pace  = briefData mtd.sales vs mtd.sales_f (the plan split evenly over the month, the same pace the Daily
 *                 Brief and the reports use), on the goal's own basis (whole store). A month nobody planned says so.
 *   Goal MER    = the plan's sales / spend when both are set, else the brand's goal ROAS (Brand settings), else none.
 *   One thing   = briefData's day issues (severity broken) first, else moved.js movesFor (the Day check rule: a move
 *                 of 25%+ and 1.5+ standard deviations against the brand's last 28 days), a bad move before a good one.
 *
 * Gate: hourly tick, from COLE_HOUR (5) Central until noon, once per Central day (settings `coleMorningDone` =
 * {date, status, tries, at, ts, error}). Until 7am it waits for every brand's yesterday to land; at 7 it sends what
 * it has. A failed send is tried again next hour, 3 tries a day. Switch: quiet job `coleMorningDm` (jobflags.js),
 * on unless the owner saves it 'off'. Goes to the owner (OWNER_EMAIL) only, as the Locus bot, never a channel.
 * Skipped brands: paused ones and The Golf Sock (moved.js SKIP), Synergy's two stores, Harborline, demo brands, and a
 * brand with no store sales and no spend in the last 7 days (not live, so not news). */
import { jobOn } from './jobflags.js';
import { dmPerson } from './morning.js';
import { movesFor, SKIP } from './moved.js';

export const COLE_HOUR = 5;
const WAIT_UNTIL = 7;      // until this Central hour the DM waits for every brand's yesterday
const MAX_TRIES = 3;
export const SKIP_ALSO = /synergy|dental fresh|veterinary formula|harborline/i;
export const V6_HOME = 'https://mobiuslocus.com/profit/v6/';
/* Send to clients on the Morning report (2026-12-09): the client dailies wait there for Cole to read and send. */
export const V6_MORNING = 'https://mobiuslocus.com/profit/v6/#/agency/all/morning/index';
/** "3 client dailies are waiting for you" (0 = no line). */
export const waitingLine = n => (n > 0 ? `${n} client ${n === 1 ? 'daily is' : 'dailies are'} waiting for you` : '');
/** How many client dailies for `day` wait for Cole: a brand with a client channel that sends review first (or has a draft),
 *  whose row for the day is not sent, skipped or handled. A draft not written yet still counts (the 5am drafts may land a
 *  minute after this DM). */
export async function clientWaiting(env, accts, day) {
  const client = (accts || []).filter(a => a && a.brief_channel && a.brief_channel !== a.slack_channel);
  if (!client.length) return 0;
  const inl = Array.from({ length: client.length }, (_, i) => `?${i + 2}`).join(',');
  const { results } = await env.DB.prepare(`SELECT act_id, status FROM briefs WHERE date = ?1 AND act_id IN (${inl})`)
    .bind(day, ...client.map(a => a.act_id)).all().catch(() => ({ results: [] }));
  const st = Object.fromEntries((results || []).map(r => [r.act_id, r.status]));
  return client.filter(a => (st[a.act_id] === 'draft') || (a.review_first && !st[a.act_id])).length;
}
const MOVE_IDS = ['totalSales', 'totalNetTaxes', 'blendedAds', 'totalOrders', 'newCustomersOrders'];

const num = v => (v == null || !isFinite(+v) ? null : +v);
export const usd = v => v == null ? 'n/a' : `${v < 0 ? '-' : ''}$${Math.round(Math.abs(v)).toLocaleString('en-US')}`;
export const xx = v => v == null ? 'n/a' : `${(Math.round(v * 100) / 100).toFixed(2)}x`;
const pctTxt = v => `${Math.abs(Math.round(v * 100))}% ${v >= 0 ? 'up' : 'down'}`;
const dayLabel = d => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });
const shortDay = d => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const monthName = ym => new Date(ym + '-15T12:00:00Z').toLocaleDateString('en-US', { month: 'long', timeZone: 'UTC' });
const noDash = s => String(s || '').replace(/\s*[—–]\s*/g, ', ');
const isMonday = d => new Date(d + 'T12:00:00Z').getUTCDay() === 1;

/** Brands that get a line: active, not paused, not hands off, not a demo. */
export function eligible(accts) {
  return (accts || []).filter(a => a && a.act_id && !/^demo_/.test(a.act_id) && !SKIP.test(a.name || '') && !SKIP_ALSO.test(a.name || ''));
}

/** Pace vs plan, from briefData's month to date. null = no plan for the month. */
/* Only the days that HAVE sales count on both sides (review 2026-12-01): mtd.sales_f sums the plan over every day up to
   yesterday, so a day not synced yet would read as a whole day behind. */
export function paceOf(bd) {
  const g = bd && bd.goals;
  if (!bd || !bd.goals_planned || !g || g.sales == null) return null;
  let sales = 0, plan = 0, n = 0;
  for (const x of bd.days || []) if (x.a && x.a.sales != null && x.f && x.f.sales != null) { sales += +x.a.sales; plan += +x.f.sales; n++; }
  if (!n || !(plan > 0)) return null;
  const diff = sales - plan;
  const state = diff < -0.03 * plan ? 'behind' : diff > 0.05 * plan ? 'ahead' : 'on';
  return { state, diff, mtd: sales, plan };
}
/** The MER the brand is judged against, every brand the same order (Yak 12-14: Rob planned December at 3.75x and the
 *  daily showed 2.50x):
 *   1. the month plan's own Store MER goal (goals_json[month].amer, typed on the Plan page; briefData's goals carry it)
 *   2. the brand's goal ROAS (Brand settings, the MER floor)
 *   3. the plan's own sales / spend (a whole store ratio, so only a fallback against an online MER).
 *  `ym` names the month when there is no briefData (the morning report). */
export function goalMer(bd, acct, ym = null) {
  const planned = bd && bd.goals_planned && bd.goals && num(bd.goals.amer);
  if (planned && planned > 0) return planned;
  const own = monthAmer(acct, ym || (bd && bd.month) || null);
  if (own) return own;
  const r = num(acct && acct.target_roas);
  if (r && r > 0) return r;
  const g = bd && bd.goals;
  return bd && bd.goals_planned && g && g.sales > 0 && g.spend > 0 ? g.sales / g.spend : null;
}

/* goals_json[ym].amer, else default's when default was set for that month; null otherwise */
function monthAmer(acct, ym) {
  if (!acct || !acct.goals_json || !/^\d{4}-\d{2}$/.test(ym || '')) return null;
  let g = acct.goals_json;
  if (typeof g === 'string') { try { g = JSON.parse(g); } catch { return null; } }
  const own = g && g[ym], d = g && g.default;
  const v = own && typeof own === 'object' ? num(own.amer) : d && d.set && d.set.month === ym ? num(d.amer) : null;
  return v && v > 0 ? v : null;
}

/** The one thing to look at, or null. issues = yesterday's briefData issues; moves = movesFor's answer. */
export function lookAt({ has, issues, moves, mer, gMer }) {
  if (!has) return 'No numbers for yesterday yet.';
  const broken = (issues || []).find(i => i && i.severity === 'broken');
  if (broken) return `${noDash(broken.label).replace(/\.$/, '')}.`;
  const flags = (moves && moves.flags) || [];
  const pick = flags.filter(f => f.good === false).sort((a, b) => Math.abs(b.z) - Math.abs(a.z))[0]
    || [...flags].sort((a, b) => Math.abs(b.z) - Math.abs(a.z))[0];
  if (pick) return `${pick.label} ${pctTxt(pick.change)} on a normal day${pick.why ? ` (${pick.why})` : ''}.`;
  if (mer != null && gMer && mer < gMer * 0.8) return `MER well under the ${xx(gMer)} goal.`;
  return null;
}

/** One brand's line. r = the row brandRow built. */
export function brandLine(r, monday) {
  if (!r.has) return `*${r.name}*: no numbers for yesterday yet.${r.pace ? ` ${paceText(r.pace, r.month)}` : ''}`;
  const where = r.scope === 'web' ? 'online' : 'store';
  const merTxt = r.mer == null ? 'no MER (no spend)' : `${xx(r.mer)} MER${r.gMer ? ` (goal ${xx(r.gMer)})` : ''}`;
  const parts = [`*${r.name}*: ${usd(r.sales)} ${where} on ${usd(r.spend)} spend, ${merTxt}.`];
  parts.push(r.pace ? paceText(r.pace, r.month) : `No plan for ${monthName(r.month)}.`);
  if (r.look) parts.push(`Look: ${/^[A-Z][a-z]/.test(r.look) ? r.look[0].toLowerCase() + r.look.slice(1) : r.look}`);
  if (monday && r.week && r.week.mer != null) parts.push(`Last week ${xx(r.week.mer)}.`);
  return noDash(parts.join(' '));
}
const paceText = (p, ym) => p.state === 'behind' ? `Behind ${monthName(ym)} plan by ${usd(-p.diff)}.`
  : p.state === 'ahead' ? `Ahead of ${monthName(ym)} plan by ${usd(p.diff)}.` : `On track for ${monthName(ym)}.`;

/** The whole message from the brand rows. */
export function messageOf(rows, { y, monday, week, waiting = 0 }) {
  const live = rows.filter(r => r.has);
  const S = live.reduce((t, r) => t + (r.sales || 0), 0), P = live.reduce((t, r) => t + (r.spend || 0), 0);
  const behind = rows.filter(r => r.pace && r.pace.state === 'behind').length, planned = rows.filter(r => r.pace).length;
  const anyStore = live.some(r => r.scope !== 'web');
  const head = `Yesterday, ${dayLabel(y)}: ${usd(S)} ${anyStore ? 'sales' : 'online sales'} on ${usd(P)} ad spend, ${xx(P ? S / P : null)} MER across ${live.length} brand${live.length === 1 ? '' : 's'}. `
    + (planned ? `${behind ? `${behind} of ${planned} behind plan` : `All ${planned} on plan or ahead`}.` : 'No brand has a plan for the month.');
  const lines = [head];
  if (monday && week) lines.push(`Last week, ${shortDay(week.from)} to ${shortDay(week.to)}: ${usd(week.sales)} sales on ${usd(week.spend)} spend, ${xx(week.spend ? week.sales / week.spend : null)} MER.`);
  /* Behind first (most behind first), then the rest by sales. */
  const order = [...rows].sort((a, b) => ((b.pace && b.pace.state === 'behind') - (a.pace && a.pace.state === 'behind'))
    || ((a.pace && a.pace.state === 'behind') ? a.pace.diff - b.pace.diff : 0) || (b.sales || 0) - (a.sales || 0));
  const body = order.map(r => brandLine(r, monday));
  const wait = waitingLine(waiting) ? `${waitingLine(waiting)}: <${V6_MORNING}|read and send them>` : '';
  const text = noDash(`${wait ? `${wait}\n\n` : ''}${lines.join('\n')}\n\n${body.join('\n')}\n<${V6_HOME}|Open Home>`);
  return {
    text,
    blocks: [
      ...(wait ? [{ type: 'section', text: { type: 'mrkdwn', text: `*${wait}*` } }] : []),
      { type: 'section', text: { type: 'mrkdwn', text: noDash(`*${lines[0]}*${lines[1] ? `\n${lines[1]}` : ''}`) } },
      { type: 'section', text: { type: 'mrkdwn', text: noDash(body.join('\n')).slice(0, 2990) } },
      { type: 'context', elements: [{ type: 'mrkdwn', text: `<${V6_HOME}|Open Home> · MER is online store sales over all ad spend (whole store where the online split is missing)` }] },
    ],
  };
}

/** tw_daily pivots for the moves (whole store, Triple Whale), every brand in one query. */
async function movePivots(env, acts, from, to) {
  const out = Object.fromEntries(acts.map(a => [a, {}]));
  if (!acts.length) return out;
  const inl = (n, s) => Array.from({ length: n }, (_, i) => `?${i + s}`).join(',');
  const { results } = await env.DB.prepare(`SELECT act_id, date, metric, value FROM tw_daily WHERE act_id IN (${inl(acts.length, 3)}) AND date BETWEEN ?1 AND ?2 AND metric IN (${inl(MOVE_IDS.length, acts.length + 3)})`)
    .bind(from, to, ...acts, ...MOVE_IDS).all().catch(() => ({ results: [] }));
  for (const r of results || []) ((out[r.act_id] ??= {})[r.metric] ??= {})[r.date] = r.value;
  return out;
}
/** When each brand's `day` row was last written (tw_daily totalSales synced_at), one query. */
async function syncedAt(env, acts, day) {
  if (!acts.length) return {};
  const inl = Array.from({ length: acts.length }, (_, i) => `?${i + 2}`).join(',');
  const { results } = await env.DB.prepare(`SELECT act_id, synced_at FROM tw_daily WHERE date = ?1 AND metric = 'totalSales' AND act_id IN (${inl})`)
    .bind(day, ...acts).all().catch(() => ({ results: [] }));
  return Object.fromEntries((results || []).map(r => [r.act_id, r.synced_at]));
}
/* Whole = the row was written after the brand's own midnight ended `day` (the same test as moved.js movedAll).
   No localDate dep or no stamp = trusted, as before. */
export function dayWhole(stamp, tz, day, localDate) {
  if (!stamp || !localDate) return true;
  const t = new Date(String(stamp).replace(' ', 'T') + (/Z$|[+-]\d\d:?\d\d$/.test(String(stamp)) ? '' : 'Z'));
  if (isNaN(t)) return true;
  return localDate(tz || 'America/Chicago', t) > day;
}

/** Everything the DM needs, read now. d = { listAccounts, briefData, storeDaily, addDays, centralDate }. */
export async function buildColeMorning(env, d, today = d.centralDate()) {
  const y = d.addDays(today, -1), ym = y.slice(0, 7), monday = isMonday(today);
  const wFrom = d.addDays(y, -6);
  const all = await d.listAccounts(env, true);
  const accts = eligible(all);
  const waiting = await clientWaiting(env, accts, y).catch(() => 0);
  const piv = await movePivots(env, accts.map(a => a.act_id), d.addDays(y, -29), y);
  const stamps = d.localDate ? await syncedAt(env, accts.map(a => a.act_id), y) : {};
  const rows = [];
  for (const a of accts) {
    /* Never a partial DM: out of budget = the tick tries again next hour. */
    if (d.canAfford && !d.canAfford(40)) return { deferred: 'budget', rows, missing: [] };
    const bd = await d.briefData(env, a, y).catch(() => null);
    const days = {};
    for (const x of (bd && bd.days) || []) if (x.a) days[x.date] = x.a;
    /* A Monday week that starts last month: that month's days too. */
    if (monday && wFrom.slice(0, 7) !== ym) {
      const prev = await d.briefData(env, a, d.addDays(`${ym}-01`, -1)).catch(() => null);
      for (const x of (prev && prev.days) || []) if (x.a && x.date >= wFrom) days[x.date] = x.a;
    }
    const from = monday ? wFrom : y;
    /* or: y = when the week is not all split, yesterday alone may still be online (webStep tries from, then or). */
    const sd = await d.storeDaily(env, a, from, y, { web: { from, to: y, or: y } }).catch(() => null);
    const sales = {}; for (const x of (sd && sd.days) || []) sales[x.date] = x.sales;
    const scope = sd && sd.scope === 'web' ? 'web' : 'all';
    const ay = days[y] || null;
    /* Yesterday's store sales: the web split when it covers the day, else briefData's whole store (same source). */
    const ySales = sales[y] != null ? sales[y] : ay ? num(ay.sales) : null;
    const ySpend = ay ? num(ay.spend) : null;
    /* Not live: nothing sold and nothing spent in the last 7 days (the Triple Whale pivot, so the days before the
       month count too: a brand whose 1st has not synced on the 2nd is waited for, not dropped). */
    let recent = 0;
    const P = piv[a.act_id] || {};
    for (let i = 0; i < 7; i++) { const dt = d.addDays(y, -i); recent += (num(P.totalSales && P.totalSales[dt]) || 0) + (num(P.blendedAds && P.blendedAds[dt]) || 0); }
    for (let i = 0; i < 7; i++) { const z = days[d.addDays(y, -i)]; if (z) recent += (num(z.sales) || 0) + (num(z.spend) || 0); }
    const pace = paceOf(bd);
    if (!recent && ySales == null && !pace) continue;
    const has = ySales != null && ySpend != null;
    const mer = has && ySpend > 0 ? ySales / ySpend : null, gMer = goalMer(bd, a);
    const moves = has ? movesFor(a, piv[a.act_id] || {}, y, d.addDays) : null;
    let week = null;
    if (monday) {
      let ws = 0, wp = 0, n = 0;
      for (let i = 0; i < 7; i++) {
        const dt = d.addDays(y, -i), z = days[dt];
        const s = sales[dt] != null ? sales[dt] : z ? num(z.sales) : null, p = z ? num(z.spend) : null;
        if (s != null) { ws += s; n++; }
        if (p != null) wp += p;
      }
      week = n ? { sales: ws, spend: wp, mer: wp > 0 ? ws / wp : null } : null;
    }
    /* A day synced before the brand's own midnight is still partial: waited for like a missing one (review 2026-12-01). */
    const partial = has && !dayWhole(stamps[a.act_id], a.tz, y, d.localDate);
    rows.push({ act_id: a.act_id, name: a.name, month: ym, has, partial, scope: sales[y] != null ? scope : 'all', sales: ySales, spend: ySpend,
      mer, gMer, pace, week, look: lookAt({ has, issues: ay && ay.issues, moves, mer, gMer }) });
  }
  const wk = monday ? rows.reduce((t, r) => r.week ? { sales: t.sales + r.week.sales, spend: t.spend + r.week.spend } : t, { sales: 0, spend: 0 }) : null;
  const week = wk ? { from: wFrom, to: y, ...wk } : null;
  return { date: y, today, monday, rows, missing: rows.filter(r => !r.has || r.partial).map(r => r.name), waiting, message: messageOf(rows, { y, monday, week, waiting }) };
}

/** The hourly tick. d = buildColeMorning's deps + { getSetting, putSetting, centralHour, slackApi, ownerEmail }. */
export async function coleMorningTick(env, d) {
  if (!(await jobOn(env, 'coleMorningDm', d.getSetting))) return { skipped: 'quiet' };
  const hour = d.centralHour();
  if (hour < COLE_HOUR || hour >= 12) return { skipped: hour < COLE_HOUR ? `before ${COLE_HOUR}am Central` : 'after noon' };
  const today = d.centralDate();
  let done = {}; try { done = JSON.parse((await d.getSetting(env, 'coleMorningDone')) || '{}') || {}; } catch {}
  if (done.date !== today) done = { date: today, tries: 0 };
  if (done.status === 'sent') return { skipped: 'sent today' };
  if ((done.tries || 0) >= MAX_TRIES) return { skipped: 'gave up today', error: done.error };
  if (d.canAfford && !d.canAfford(120)) return { deferred: 'budget' };
  let built;
  try { built = await buildColeMorning(env, d, today); } catch (e) { return { error: `could not read the numbers: ${e.message}` }; }
  if (built.deferred) return { deferred: built.deferred };
  if (!built.rows.length) return { skipped: 'no brand with numbers' };
  if (built.missing.length && hour < WAIT_UNTIL) return { waiting: built.missing };
  /* The try is written BEFORE the send, so a run killed mid-send is not repeated more than MAX_TRIES times. */
  done.tries = (done.tries || 0) + 1; done.status = 'trying'; done.at = new Date().toISOString();
  await d.putSetting(env, 'coleMorningDone', JSON.stringify(done));
  const r = await dmPerson(env, d, d.ownerEmail, built.message).catch(e => ({ ok: false, error: e.message }));
  if (r.ok) { done.status = 'sent'; done.ts = r.ts; delete done.error; } else { done.status = 'failed'; done.error = r.error; }
  await d.putSetting(env, 'coleMorningDone', JSON.stringify(done));
  return { date: today, status: done.status, brands: built.rows.length, error: done.error };
}

/** Owner routes: GET /api/cole-morning (what it would send now, plus today's state), POST /api/cole-morning/send
 *  (send it to the owner now; does not mark today's DM as sent). */
export async function handleColeMorning(request, env, path, isOwner, d, json) {
  if (path !== '/api/cole-morning' && path !== '/api/cole-morning/send') return null;
  if (!isOwner) return json({ error: 'Only the owner can see this.' }, 403);
  const today = d.centralDate();
  if (path === '/api/cole-morning' && request.method === 'GET') {
    const b = await buildColeMorning(env, d, today);
    if (b.deferred) return json({ error: 'Out of budget for this request; try again.' }, 503);
    let done = null; try { done = JSON.parse((await d.getSetting(env, 'coleMorningDone')) || 'null'); } catch {}
    return json({ date: b.date, monday: b.monday, rows: b.rows, missing: b.missing, text: b.message.text, on: await jobOn(env, 'coleMorningDm', d.getSetting), done });
  }
  if (path === '/api/cole-morning/send' && request.method === 'POST') {
    const b = await buildColeMorning(env, d, today);
    if (b.deferred) return json({ error: 'Out of budget for this request; try again.' }, 503);
    if (!b.rows.length) return json({ error: 'No brand has numbers yet.' }, 409);
    const r = await dmPerson(env, d, d.ownerEmail, b.message);
    return r.ok ? json({ ok: true, ts: r.ts, brands: b.rows.length }) : json({ error: `Slack said: ${r.error}` }, 502);
  }
  return json({ error: 'method' }, 405);
}
