/* The spend loader of the engine: reads the rows the one spend rule (numbers/spend.js) needs that a caller has not
   loaded yet (the Meta sync at account level, the extra ad costs, the switch), for many brands in one batch. The old
   profit worker reads the same tables (hub.js channelRows, worker.js seriesFor), so both engines answer with one rule. */
// from engine metrics/load.js (metaSpendDays, expensesOf) and profit/worker/src/hub.js (allChannelsMany)
import { spendDays, sourceOf } from '../numbers/spend.js';

/** brand id -> { meta: { date: spend }, exp: [expense rows marked as ad spend] }, plus the switch. Three statements. */
export async function spendInputs(ctx, acts, from, to) {
  if (!acts.length) return { byAct: {}, source: sourceOf(null) };
  const [meta, exp, sw] = await ctx.db.batch([
    ['platform.metaSpendDays', { acts, from, to }],
    ['platform.adExpenses', { acts }],
    ['platform.spendSource', { acts }],
  ]);
  const byAct = {};
  for (const a of acts) byAct[a] = { meta: {}, exp: [] };
  for (const r of meta) if (byAct[r.act_id]) byAct[r.act_id].meta[r.date] = r.spend;
  for (const r of exp) if (byAct[r.act_id]) byAct[r.act_id].exp.push(r);
  return { byAct, source: sourceOf(sw[0] && sw[0].value) };
}

/** One brand's counted days over [from, to] from tracker rows already loaded. */
export function spendOfBrand(inputs, act, piv, from, to) {
  const x = (inputs.byAct || {})[act] || { meta: {}, exp: [] };
  return spendDays({ piv, metaByDate: x.meta, expenses: x.exp, from, to, source: inputs.source });
}
