/* GET /pw/api/attr-source: where one brand's attributed numbers come from (own tracking PR 4). The PUT stays on the old
   worker (owner only, a settings write). */
// from profit/worker/src/attrsource.js (attrSourceRead)
import { fail, isEngineError } from '../platform/errors.js';
import { swallowed } from '../platform/log.js';
import { addDays, dayIn } from '../platform/time.js';
import { ATTR_MODES, attrMode, gatePasses } from '../platform/attrsource.js';

/* A table the order join makes on its first run reads as none until then, as the old route's catch did. */
async function soft(read) {
  try { return await read; } catch (e) {
    if (isEngineError(e)) throw e;
    swallowed('the Locus tables are not there before the first order join, which the old route reads as none', e);
    return null;
  }
}

export async function attrSourceGet(ctx) {
  const act = ctx.scope.brand;
  const brand = await ctx.brands.one(act);
  if (!brand) fail(404, 'unknown account');
  const today = dayIn(brand.tz, ctx.now);
  const from = addDays(today, -14), to = addDays(today, -1);
  const mode = attrMode((await ctx.db.one('ads.attrSource', {}))?.value);
  const gate = gatePasses((await ctx.db.one('ads.lcGate', {}))?.value, ctx.now.getTime());
  const first = await soft(ctx.db.one('ads.lcFirstDay', { act }));
  const cov = await soft(ctx.db.one('ads.lcCoverage', { act, from, to }));
  const orders = Number(cov?.orders) || 0, touched = Number(cov?.touched) || 0;
  return { act, mode, modes: ATTR_MODES, lc_from: first?.d || null, gate,
    coverage_14d: { from, to, orders, touched, paid: Number(cov?.paid) || 0, share: orders ? touched / orders : null } };
}
