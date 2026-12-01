/* All brands: the reads. Every number is a metrics.js Metric for that brand, the same call the brand's Home makes,
   so a row equals that brand's Home: store sales today, store sales for the last 7 days, ad spend for the last 7
   days, Store MER for the last 7 days with its goal (goals.js). Brands are read three at a time. The waiting counts
   come from the Approvals reads, the change counts from metrics.changes('all', last 7 days). No writes. */

import { storeSales, adSpend, storeMer, changes } from '../../metrics.js';
import { windowFor } from '../../window.js';
import { loadApprovals } from '../approvals/reads.js';
import { approvalsModel, waitingByBrand } from '../approvals/model.js';
import { changesByBrand } from './model.js';

const O = { compare: 'none', series: false, breakdown: false };
async function pool(list, n, fn) {
  const out = new Array(list.length);
  let at = 0;
  await Promise.all(Array.from({ length: Math.min(n, list.length) }, async () => { while (at < list.length) { const i = at++; out[i] = await fn(list[i]); } }));
  return out;
}
/** One brand's four Metrics. */
export async function brandNumbers(b, now = Date.now()) {
  const today = windowFor(b, { preset: 'today' }, now), week = windowFor(b, { preset: '7d' }, now);
  const [t, w, s, m] = await Promise.all([
    storeSales(b, today, { ...O, goal: false }), storeSales(b, week, { ...O, goal: false }), adSpend(b, week, { ...O, goal: false }), storeMer(b, week, O),
  ]);
  return { brand: b, today: t, week: w, spend: s, mer: m, win: { today, week } };
}
/** -> { list, waiting, changes, failed } */
export async function loadAllBrands(brands, { now = Date.now() } = {}) {
  const live = (brands || []).filter(b => !b.status || b.status === 'active');
  const today = windowFor(null, { preset: 'today' }, now), week = windowFor(null, { preset: '7d' }, now);
  const [list, ap, ch, totals] = await Promise.all([
    pool(live, 3, b => brandNumbers(b, now)),
    loadApprovals().catch(() => null),
    changes('all', week).catch(() => null),
    /* the totals strip: metrics.js 'all' reads (every brand in one agency read, with its source and as-of) */
    Promise.all([storeSales('all', today, { ...O, goal: false }), storeSales('all', week, { ...O, goal: false }), adSpend('all', week, { ...O, goal: false }), storeMer('all', week, O)])
      .then(([t, w, s, m]) => ({ today: t, week: w, spend: s, mer: m })),
  ]);
  const failed = [];
  if (!ap) failed.push('waiting counts');
  if (!ch || ch.state === 'error') failed.push('changes');
  const am = ap ? approvalsModel(ap, { brands }) : null;
  return { list, totals, waiting: am ? waitingByBrand(am) : {}, waitingTotal: am ? am.total : null, changes: ch ? changesByBrand(ch.rows) : {}, changesTotal: ch && ch.state !== 'error' ? ch.rows.length : null, failed, week };
}
