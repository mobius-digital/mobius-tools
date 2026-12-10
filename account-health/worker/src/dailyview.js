/* THE CLIENT'S DAILY IN LOCUS (2026-12-09). The "See the full daily" button under the Slack client daily opens Locus's
 * own client report page (profit/v6/report.html?t=<report token>&period=daily&start=<date>), which reads
 *   profit GET /api/daily-view/<token>?date=YYYY-MM-DD  ->  this worker's GET /api/daily-view/<token>?date=
 * The token is the brand's report token (settings reportTokens, the one the weekly and monthly links use), so the link
 * is its own auth and names exactly one brand. Any day from yesterday (the brand's own clock) back DAILY_DAYS days;
 * no date = yesterday. Today and later are refused (a day is not over until midnight), and so is anything older.
 *
 * A WHITELIST: dailyViewJson copies only named numbers and short strings from the same input the Slack daily is built
 * from (worker.js clientDailyFor raw + clientChannelsFor, through clientstyles.js dailyModel and threadModel), so a
 * field added to those later can never reach the page. Never in it: costs, margins, profit, team notes, Cole's note,
 * Slack ids, ad account ids, campaign or ad names. The numbers are recomputed on every open (the page says so).
 *
 * Everything the route needs from worker.js comes in `deps`, so this file imports nothing from it and the offline test
 * (test-dailyview.mjs) runs it with fakes. */
import { dailyModel, threadModel } from './clientstyles.js';

export const DAILY_DAYS = 60;
export const TOKEN_RE = /^[a-f0-9]{16,}$/;
export const BAD_LINK = 'This report link is no longer valid.';
export const NOT_OVER = 'That day is not over yet. Its numbers are ready the morning after.';
export const TOO_OLD = `Daily numbers go back ${DAILY_DAYS} days. Your weekly and monthly reports cover earlier dates.`;
export const BAD_DATE = 'That is not a date.';
export const NOT_IN = 'The numbers for that day are not in yet.';

const isDate = s => /^\d{4}-\d{2}-\d{2}$/.test(String(s || '')) && !isNaN(Date.parse(`${s}T12:00:00Z`)) && new Date(`${s}T12:00:00Z`).toISOString().slice(0, 10) === s;
const plusDays = (ymd, n) => { const d = new Date(`${ymd}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const num = v => (v != null && v !== '' && isFinite(+v) ? +v : null);
const pos = v => (num(v) != null && +v > 0 ? +v : null);
const DASHES = new RegExp(`\\s*[${String.fromCharCode(0x2013, 0x2014)}]\\s*`, 'g');
const words = (s, n = 200) => String(s ?? '').replace(DASHES, ', ').replace(/[*_`]/g, '').replace(/\s+/g, ' ').trim().slice(0, n);
const TONES = ['good', 'warn', 'bad'];

/** The days a link may open, from the brand's local today: latest = yesterday, oldest = DAILY_DAYS before it. */
export function dailyWindow(today) {
  const latest = plusDays(today, -1);
  return { latest, oldest: plusDays(latest, -(DAILY_DAYS - 1)) };
}
/** The asked day against the window. -> { date } or { status, error }. No date = the latest day. */
export function checkDailyDate(asked, today) {
  const w = dailyWindow(today);
  if (asked == null || asked === '') return { date: w.latest, ...w };
  if (!isDate(asked)) return { status: 400, error: BAD_DATE };
  if (asked > w.latest) return { status: 400, error: NOT_OVER };
  if (asked < w.oldest) return { status: 400, error: TOO_OLD };
  return { date: asked, ...w };
}

/** The page's numbers. `input` = clientDailyFor(..., { raw: true }); `channels` = clientChannelsFor rows. Pure. */
export function dailyViewJson(input = {}, channels = [], { latest = null, oldest = null } = {}) {
  const m = dailyModel(input);
  const t = threadModel({ currency: m.currency, channels, date: input.date, today: input.today, daily: m });
  const date = isDate(input.date) ? input.date : null;
  const from = { day: date, week: isDate(input.week?.from) ? input.week.from : date, month: date ? `${date.slice(0, 8)}01` : null };
  const sections = m.sections.map(s => {
    const newCust = pos(s.new_cust) ?? pos(input[s.key]?.new_cust);
    const spend = num(s.spend);
    return {
      key: s.key, name: words(s.name, 40), from: from[s.key] || date, to: date,
      sales: num(s.total), store: num(s.store), spend, mer: num(s.mer), tone: TONES.includes(s.tone) ? s.tone : null,
      plan: pos(s.plan), spend_plan: pos(s.spend_plan),
      new_cust: newCust, cac: pos(s.cac) ?? (newCust && spend > 0 ? spend / newCust : null),
      channels: m.multi ? (s.channels || []).slice(0, 8).map(c => ({ label: words(c.label, 40), sales: num(c.sales) ?? 0 })) : [],
    };
  });
  const platforms = t.chans.slice(0, 8).map(c => {
    const spend = num(c.spend), synced = !!c.attr;
    const sales = synced ? num(c.attr.rev) ?? 0 : null, orders = synced ? Math.round(num(c.attr.orders) ?? 0) : null;
    return { name: words(c.name, 30), spend, sales, orders,
      roas: synced && spend > 0 ? sales / spend : null, cpa: synced && orders > 0 && spend > 0 ? spend / orders : null };
  });
  const url = String(input.updates_url || '');
  return {
    brand: words(m.brand || 'Your brand', 80), date, currency: /^[A-Z]{3}$/.test(String(m.currency)) ? m.currency : 'USD',
    latest: isDate(latest) ? latest : null, oldest: isDate(oldest) ? oldest : null,
    scope: input.scope === 'web' ? 'web' : 'all', multi: !!m.multi,
    goal_mer: pos(m.goal), break_even: pos(m.be), goal_set: input.goal_set !== false,
    sections, platforms,
    changes: (Array.isArray(input.changes) ? input.changes : []).map(l => words(l, 240)).filter(Boolean).slice(0, 4),
    updates_url: /^https:\/\/mobiuslocus\.com\//.test(url) ? url : null,
  };
}

/** GET /api/daily-view/<token>?date=. deps: { tokens(), resolveBrandId(id), acctOf(id), localDate(tz), briefData(acct,
 *  day), clientDailyFor(acct, day, data, today), clientChannelsFor(acct, day, a) }. -> { status, body } */
export async function dailyViewRoute(token, asked, deps) {
  if (!TOKEN_RE.test(String(token || ''))) return { status: 404, body: { error: BAD_LINK } };
  const tokens = (await deps.tokens().catch(() => null)) || {};
  const row = Object.prototype.hasOwnProperty.call(tokens, token) ? tokens[token] : null;
  if (!row || !row.act_id) return { status: 404, body: { error: BAD_LINK } };
  const id = await deps.resolveBrandId(row.act_id).catch(() => null);
  const acct = id ? await deps.acctOf(id).catch(() => null) : null;
  if (!acct) return { status: 404, body: { error: BAD_LINK } };
  return dailyViewFor(acct, asked, deps);
}

/** The same answer for a brand already known: the signed-in route GET /api/daily-view?act=<brand>&date= (Reports >
 *  Daily inside the Locus app, 2026-12-09). brandguard decides who may name the brand (a client its own only). */
export async function dailyViewFor(acct, asked, deps) {
  if (!acct) return { status: 404, body: { error: 'Unknown brand.' } };
  const today = deps.localDate(acct.tz);
  const want = checkDailyDate(asked, today);
  if (want.error) return { status: want.status, body: { error: want.error, brand: words(acct.name, 80), latest: dailyWindow(today).latest } };
  const data = await deps.briefData(acct, want.date).catch(() => null);
  const a = (data?.days || []).find(x => x.date === want.date)?.a;
  if (!data || !a || a.sales == null) return { status: 400, body: { error: NOT_IN, brand: words(acct.name, 80), latest: want.latest } };
  const input = await deps.clientDailyFor(acct, want.date, data, today);
  const channels = await deps.clientChannelsFor(acct, want.date, a).catch(() => []);
  return { status: 200, body: dailyViewJson(input, channels, want) };
}
