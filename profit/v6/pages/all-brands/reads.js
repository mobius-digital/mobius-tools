/* All brands: the reads. Every number is a metrics.js Metric for that brand, the same call the brand's Home makes,
   so a row equals that brand's Home: store sales today, store sales for the last 7 days, ad spend for the last 7
   days, Store MER for the last 7 days with its goal (goals.js). Brands are read three at a time. The totals row is
   those rows added up (model.js totalsOf). The waiting counts
   come from the Approvals reads, the change counts from metrics.changes('all', last 7 days). No writes. */

import { storeSales, adSpend, storeMer, changes, todayByHour } from '../../metrics.js';
import { windowFor } from '../../window.js';
import { loadApprovals } from '../approvals/reads.js';
import { approvalsModel, waitingByBrand } from '../approvals/model.js';
import { changesByBrand, brandRows, totalsOf } from './model.js';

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
    storeSales(b, today, { ...O, goal: false }), storeSales(b, week, { ...O, goal: false }), adSpend(b, week, { ...O, goal: false, breakdown: true }), storeMer(b, week, O),
  ]);
  /* a $0 today needs a second look before it is shown as $0: the hours read so far and today's ad spend (model.js
     todayMissing). Only read when today is $0, so a brand with sales costs nothing extra. */
  let probe = null;
  if (t && t.state === 'ok' && t.value === 0) {
    const [hrs, sp] = await Promise.all([todayByHour(b).catch(() => ({ hours: [] })), adSpend(b, today, { ...O, goal: false }).catch(() => null)]);
    probe = { hours: (hrs && hrs.hours) || [], spend: sp && sp.state === 'ok' ? sp.value : null };
  }
  return { brand: b, today: t, week: w, spend: s, mer: m, probe, win: { today, week } };
}
/** -> { list, waiting, changes, failed } */
export async function loadAllBrands(brands, { now = Date.now() } = {}) {
  const live = (brands || []).filter(b => !b.status || b.status === 'active');
  const week = windowFor(null, { preset: '7d' }, now);
  const [list, ap, ch] = await Promise.all([
    pool(live, 3, b => brandNumbers(b, now)),
    loadApprovals().catch(() => null),
    changes('all', week).catch(() => null),
  ]);
  /* the totals are the rows added up (model.js totalsOf), never a second agency read that can disagree with them
     (audit 12-06: the agency read said $83,423 of spend while the rows added up to $107,133) */
  const totals = totalsOf(brandRows(list));
  const failed = [];
  if (!ap) failed.push('waiting counts');
  if (!ch || ch.state === 'error') failed.push('changes');
  const am = ap ? approvalsModel(ap, { brands }) : null;
  return { list, totals, waiting: am ? waitingByBrand(am) : {}, waitingTotal: am ? am.total : null, changes: ch ? changesByBrand(ch.rows) : {}, changesTotal: ch && ch.state !== 'error' ? ch.rows.length : null, failed, week };
}
