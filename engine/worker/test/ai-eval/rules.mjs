/* The offline half of the AI eval: the cases whose answer is a rule, run through the REAL rule code.
     rule    profit/worker/src/hub.js buyerList (the daily ad calls) on node:sqlite built from the case's snapshot,
             then the hands-off filter (profit/worker/src/handsoff.js) the way account-health buyerlist.js applies it
     ladder  engine numbers/ladder.js ladderCall (the War Room store call)
     goal    engine numbers/goals.js resolveGoal (the one goal)
     cross   the same numbers through the War Room record (season.js standCall) and the war page call (season.js
             callOf): both must give the same step
   Every snapshot is made-up sample-world data (North Kites, River Tea). Nothing reads the network. */
import { DatabaseSync } from 'node:sqlite';
import { buyerList } from '../../../../profit/worker/src/hub.js';
import { handsOff } from '../../../../profit/worker/src/handsoff.js';
import { standCall, callOf } from '../../../../profit/worker/src/season.js';
import { ladderCall, ladderFor } from '../../src/numbers/ladder.js';
import { resolveGoal } from '../../src/numbers/goals.js';

const SCHEMA = `CREATE TABLE connections (id TEXT, brand_id TEXT, kind TEXT, external_id TEXT, last_error TEXT);
  CREATE TABLE tw_ad_attr (act_id TEXT, date TEXT, ad_id TEXT, model TEXT, revenue REAL, orders REAL, platform TEXT);
  CREATE TABLE p_br_doc (act_id TEXT, line_id TEXT, key TEXT, data_json TEXT);
  CREATE TABLE daily_insights (act_id TEXT, date TEXT, spend REAL);
  CREATE TABLE ad_daily (act_id TEXT, ad_id TEXT, date TEXT, spend REAL, impressions INTEGER, reach INTEGER, link_clicks INTEGER, leads REAL, video_3s INTEGER, purchases REAL DEFAULT 0);
  CREATE TABLE ads (act_id TEXT, ad_id TEXT, name TEXT, adset_id TEXT, campaign_id TEXT, created_time TEXT, first_spend_date TEXT);
  CREATE TABLE meta_adsets (act_id TEXT, adset_id TEXT, campaign_id TEXT, name TEXT, status TEXT, daily_budget REAL);
  CREATE TABLE meta_campaigns (act_id TEXT, campaign_id TEXT, objective TEXT);
  CREATE TABLE tw_order_touch (act_id TEXT, order_id TEXT, date TEXT, model TEXT, platform TEXT, ad_id TEXT, weight REAL, click_date TEXT);
  CREATE TABLE tw_orders (act_id TEXT, order_id TEXT, customer_id TEXT, date TEXT, total REAL);`;

/** The day before the snapshot's today: the last full day the calls read. */
export const LAST_DAY = '2026-11-24';
const addDays = (d, n) => new Date(Date.parse(`${d}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);

function dbOf() {
  const db = new DatabaseSync(':memory:');
  db.exec(SCHEMA);
  const bindSql = sql => sql.replace(/\?(\d+)/g, (_, n) => ':p' + n);
  const vals = a => Object.fromEntries(a.map((v, i) => ['p' + (i + 1), v === undefined ? null : v]));
  const stmt = sql => { let args = []; const st = () => db.prepare(bindSql(sql));
    return { bind(...a) { args = a; return this; }, async first() { return st().get(vals(args)) || null; }, async all() { return { results: st().all(vals(args)) }; }, async run() { return st().run(vals(args)); } }; };
  const ins = (t, ...v) => db.prepare(`INSERT INTO ${t} VALUES (${v.map(() => '?').join(',')})`).run(...v);
  return { env: { DB: { prepare: stmt } }, ins };
}

/** Seed one brand from a case snapshot:
 *  { brand: { act_id, name, target_cpa?, target_roas?, goals? }, rules?: {...p_br_doc rules},
 *    sets: [{ id, name, objective?, budget?, ads: [{ id, days, spend, impr?, reach?, clicks?, leads?, v3?, meta_buys?,
 *      prev?: { impr, reach, clicks }, last_click?: [orders, revenue, daysAgo?], first_click?: [orders, revenue] }] }] } */
function seed(ins, snap) {
  const b = snap.brand, act = 'act_' + b.act_id.replace(/^brand_/, '');
  const T = LAST_DAY;
  ins('connections', 'c_' + act, b.act_id, 'meta', act, null);
  for (let k = 0; k <= 28; k += 7) ins('daily_insights', act, addDays(T, -k), 500);
  if (snap.rules) ins('p_br_doc', b.act_id, '', 'rules', JSON.stringify(snap.rules));
  for (const s of snap.sets || []) {
    const cmp = 'cmp_' + s.id;
    ins('meta_campaigns', act, cmp, s.objective || 'OUTCOME_SALES');
    ins('meta_adsets', act, s.id, cmp, s.name || s.id, 'ACTIVE', s.budget ?? 100);
    for (const a of s.ads || []) {
      const days = a.days ?? 9, first = addDays(T, -(days - 1));
      ins('ads', act, a.id, a.name || `Ad ${a.id}`, s.id, cmp, `${first}T00:00:00Z`, first);
      for (let k = 0; k < Math.min(days, 14); k++) {
        const p = k >= 7 && a.prev ? a.prev : a;
        ins('ad_daily', act, a.id, addDays(T, -k), a.spend, p.impr ?? 2000, p.reach ?? 1500, p.clicks ?? 30, a.leads ?? 0, a.v3 ?? 0, k < 7 ? (a.meta_buys ?? 0) : 0);
      }
      /* an ad with no sale still has its zero row: the calls only read a brand whose tracker has synced the last day */
      const lc = a.last_click || [0, 0, 0];
      ins('tw_ad_attr', b.act_id, addDays(T, -(lc[2] || 0)), a.id, 'lastPlatformClick', lc[1], lc[0], 'meta');
      if (lc[2]) ins('tw_ad_attr', b.act_id, T, a.id, 'lastPlatformClick', 0, 0, 'meta');
      if (a.first_click) ins('tw_ad_attr', b.act_id, T, a.id, 'fullFirstClick', a.first_click[1], a.first_click[0], 'meta');
    }
  }
  return { act_id: b.act_id, name: b.name, currency: 'USD', tz: 'America/Chicago', target_cpa: b.target_cpa ?? null, target_roas: b.target_roas ?? null,
    goals: b.goals || {}, goals_json: JSON.stringify(b.goals || {}) };
}

/** The rule engine's answer for a rule case: the calls on its target (a set id or an ad id), after hands off. */
export async function runRule(c) {
  const { env, ins } = dbOf();
  const acct = seed(ins, c.snapshot);
  const out = await buyerList(env, { addDays, localDate: () => addDays(LAST_DAY, 1) }, [acct]);
  /* hands off: no row at all on the brand (account-health buyerlist.js does the same with this function) */
  const rows = handsOff(acct) ? [] : (out.rows || []);
  const mine = rows.filter(r => r.adset_id === c.target || r.ad_id === c.target);
  const kinds = [...new Set(mine.map(r => r.kind))].sort();
  return { call: kinds.length ? kinds.join('+') : 'none', kept_by: mine.map(r => r.kept_by).filter(Boolean)[0] || null,
    why: mine.map(r => r.why).join(' '), rows: mine.length };
}

/** The War Room ladder for a ladder case: { mer, mer6, spend, spend6, goal, hold, saved? }. */
export function runLadder(c) {
  const s = c.snapshot, r = ladderCall({ ...s, ladder: ladderFor(s.saved || null) });
  return { call: r.call, pct: r.pct, needs_confirm: r.needs_confirm, why: r.why };
}

/** The one goal for a goal case: { src, measure, platform?, date? }. */
export function runGoal(c) {
  const s = c.snapshot, g = resolveGoal(s.src, s.measure, { platform: s.platform || null, date: s.date || null });
  return { call: g.rung, value: g.value, why: g.source };
}

/** The cross-page case: the War Room record and the war page call on the same store numbers. */
export function runCross(c) {
  const s = c.snapshot;
  const record = standCall({ soFar: { mer: s.mer, spend: s.spend }, last6: { mer: s.mer6, spend: s.spend6 }, kpi: s.goal, hold: s.hold });
  const page = callOf({ target: s.goal, hold: s.hold, be: s.be }, { mer: s.mer, spend: s.spend }, { target_roas: s.goal });
  const pctOf = r => (r.call === 'raise' || r.call === 'scale' || r.call === 'double') ? r.pct : r.call === 'cut' ? -0.25 : 0;
  const same = pctOf(record) === pctOf(page);
  return { call: same ? `same:${pctOf(record)}` : `differ:${pctOf(record)}/${pctOf(page)}`, why: `${record.why} | ${page.why}` };
}

export const RUNNERS = { rule: runRule, ladder: runLadder, goal: runGoal, cross: runCross };
