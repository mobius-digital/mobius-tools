/* The spend loader of the old profit worker: reads the rows the one spend rule (engine/worker/src/numbers/spend.js)
 * needs that a caller has not loaded yet (the Meta sync at account level, the extra ad costs marked as ad spend, the
 * switch), for many brands at once. The engine has the same loader over the same tables
 * (engine/worker/src/platform/spend.js), so both engines answer with one rule and the compare page stays green. */
import { spendDays, sourceOf } from '../../../engine/worker/src/numbers/spend.js';

const marks = (n, start) => Array.from({ length: n }, (_, i) => `?${i + start}`).join(',');
const soft = p => p.then(r => (r && r.results) || []).catch(() => []);

/** brand id -> { meta: { date: spend }, exp: [rows] }, plus the switch. Three queries, whatever the brand count. */
export async function spendInputs(env, acts, from, to) {
  const list = (acts || []).filter(Boolean);
  const byAct = Object.fromEntries(list.map(a => [a, { meta: {}, exp: [] }]));
  if (!list.length || !env || !env.DB) return { byAct, source: sourceOf(null) };
  const q = marks(list.length, 3), q1 = marks(list.length, 1);
  const [meta, exp, sw] = await Promise.all([
    soft(env.DB.prepare(`SELECT c.brand_id AS act_id, d.date AS date, SUM(d.spend) AS spend FROM daily_insights d
      JOIN (SELECT DISTINCT brand_id, external_id FROM connections WHERE kind = 'meta') c ON c.external_id = d.act_id
      WHERE d.date BETWEEN ?1 AND ?2 AND c.brand_id IN (${q}) GROUP BY c.brand_id, d.date`).bind(from, to, ...list).all()),
    soft(env.DB.prepare(`SELECT * FROM p_expense WHERE act_id IN (${q1}) AND is_ad_spend = 1 ORDER BY id`).bind(...list).all()),
    soft(env.DB.prepare(`SELECT value FROM settings WHERE key = 'spendSource'`).all()),
  ]);
  for (const r of meta) if (byAct[r.act_id]) byAct[r.act_id].meta[r.date] = r.spend;
  for (const r of exp) if (byAct[r.act_id]) byAct[r.act_id].exp.push(r);
  return { byAct, source: sourceOf(sw[0] && sw[0].value) };
}

/** One brand's counted days over [from, to] from tracker rows already loaded (same answer as the engine's). */
export function spendOfBrand(inputs, act, piv, from, to) {
  const x = ((inputs && inputs.byAct) || {})[act] || { meta: {}, exp: [] };
  return spendDays({ piv, metaByDate: x.meta, expenses: x.exp, from, to, source: inputs && inputs.source });
}
