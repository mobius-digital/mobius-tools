/* All brands: the pure parts (no DOM, no network; tests/agency.mjs). One row per brand, worst first. Every number
   on a row is a Metric from metrics.js (the same reads as the brand's Home) and the totals strip is metrics.js
   'all' Metrics (reads.js); this file works out no number. Goal standing is metrics.goalStatus; this file only
   orders the rows and writes the links. */

import { goalStatus } from '../../metrics.js';
import { linkFor, approvalsHref } from '../approvals/model.js';

const ok = v => v != null && isFinite(v);
const val = m => (m && m.state !== 'error' && m.state !== 'not_connected' && ok(m.value) ? +m.value : null);

/** The agency Changes page (A1's), or the v5 one until it is built. No ?brand= (A1 does not promise to read it). */
export const changesHref = () => linkFor('changes/index', { v6: '#/agency/all/changes/index', v5: '#/agency/all/a-platforms/changes' });

/** Where a brand stands against its MER goal (metrics.goalStatus). -> { id, tone, text, rank } (rank 0 is worst) */
export function standing({ mer, connected, state }) {
  if (!connected) return { id: 'off', tone: 'bad', text: 'Store not connected', rank: 0 };
  if (state === 'error') return { id: 'error', tone: 'bad', text: 'Could not read', rank: 0 };
  const v = val(mer), g = mer && mer.goal && ok(mer.goal.value) ? +mer.goal.value : null;
  if (v == null) return { id: 'pending', tone: 'quiet', text: (mer && mer.stateNote) || 'Not synced yet', rank: 2 };
  const s = goalStatus(v, g, 'up');
  if (s == null) return { id: 'nogoal', tone: 'quiet', text: 'No goal set', rank: 2 };
  return s === 'under' ? { id: 'under', tone: 'warn', text: 'Under goal', rank: 1 } : { id: 'met', tone: 'good', text: 'At or over goal', rank: 3 };
}

/** One row per brand. list: [{ brand, today, week, spend, mer }] (Metrics); waiting / changes: counts by brand id. */
export function brandRows(list, { waiting = {}, changes = {} } = {}) {
  const rows = list.map(x => {
    const b = x.brand;
    /* connected = the store read itself did not say not_connected. Shopify comes through the Mobius Digital app, never
       a row in the brand's connections list, so that list cannot say whether a store is in (audit 12-06: VetriPaws
       read "Store not connected" with 103 days of Shopify orders). */
    const connected = ![x.today, x.week].some(m => m && m.state === 'not_connected');
    const st = standing({ mer: x.mer, connected, state: [x.today, x.week, x.spend, x.mer].every(m => m && m.state === 'error') ? 'error' : 'ok' });
    const slug = encodeURIComponent(b.slug);
    return {
      id: b.id, name: b.name, slug: b.slug, color: b.color || null, handsOff: !!b.handsOff, connected,
      mer: val(x.mer), goal: x.mer && x.mer.goal && ok(x.mer.goal.value) ? x.mer.goal : null,
      metrics: { today: x.today, week: x.week, spend: x.spend, mer: x.mer }, probe: x.probe || null, tz: x.brand && x.brand.tz,
      status: st, waiting: waiting[b.id] || 0, changes: changes[b.id] || 0,
      href: '#/brand/' + slug + '/home/index',
      waitingHref: approvalsHref('brand=' + slug),
      changesHref: changesHref(),
    };
  });
  /* worst first: not connected or unread, then under goal, then no number or no goal, then at goal; ties by name */
  return rows.sort((a, b) => a.status.rank - b.status.rank || String(a.name).localeCompare(String(b.name)));
}
/** Brands whose own row has a number that is not ok (not read, not synced, not connected, stale): the strip names
    them, so the gap between the totals (one agency read) and the rows below is explained. */
const FINE = new Set(['ok', 'partial_day']);
export const unread = rows => rows.filter(r => ['today', 'week', 'spend', 'mer'].some(k => { const m = r.metrics[k]; return !m || !FINE.has(m.state); })).map(r => r.name);
/** Changes per brand id from metrics.changes('all', win).rows. */
export const changesByBrand = rows => { const out = {}; for (const r of rows || []) if (r && r.brandId) out[r.brandId] = (out[r.brandId] || 0) + 1; return out; };

/* ---------- the totals (audit 12-06: the totals were one agency read that disagreed with the rows, $83,423 under
   $107,133 of rows). The total is now the rows added up, so it always equals what the table shows. ---------- */
const okv = m => (m && m.state !== 'error' && m.state !== 'not_connected' && ok(m.value) ? +m.value : null);
const sumOf = (list, k) => { let t = 0, any = false; for (const r of list) { const v = okv(r.metrics[k]); if (v != null) { t += v; any = true; } } return any ? Math.round(t * 100) / 100 : null; };
/** The totals row from the rows: today, week and spend are the rows' sums; MER is the week sales over the spend of the
    brands that have both (so a brand with no store read never drags the total MER down). -> { today, week, spend, mer,
    left: [names of brands missing from a sum] }, Metric-like objects the page prints. */
export function totalsOf(rows = []) {
  const m = (value, format) => ({ value, format, state: value == null ? 'pending' : 'ok', source: { name: 'The rows added up' } });
  const both = rows.filter(r => okv(r.metrics.week) != null && okv(r.metrics.spend) != null);
  const ws = sumOf(both, 'week'), ss = sumOf(both, 'spend');
  const left = rows.filter(r => ['today', 'week', 'spend'].some(k => okv(r.metrics[k]) == null)).map(r => r.name);
  return { today: m(sumOf(rows, 'today'), 'money'), week: m(sumOf(rows, 'week'), 'money'), spend: m(sumOf(rows, 'spend'), 'money'),
    mer: m(ws != null && ss ? Math.round((ws / ss) * 100) / 100 : null, 'ratio'), left };
}
/** Today's store read is missing, not a day with no sales. THE SAME RULE as PR #541's home helper
    todayStoreMissing (pages/home): $0 with no hourly read behind it; or $0 while ads spent today (live Yak: 14 hours
    of $0 next to $151 of spend); or $0 with the hours stopping more than 3 hours before now. A $0 day hour by hour
    with no spend and hours up to now is a real $0 (a small brand at 7am). Once #541 merges, call its helper here. */
export function todayMissing({ sales, hours, spend, nowHour } = {}) {
  if (!ok(sales)) return true;
  if (+sales !== 0) return false;
  const hs = (hours || []).filter(x => x && ok(x.sales));
  if (!hs.length) return true;
  if (ok(spend) && +spend > 0) return true;
  const last = Math.max(...hs.map(x => +x.hour).filter(Number.isFinite));
  return ok(nowHour) && Number.isFinite(last) && +nowHour - last > 3;
}
/** The brand's hour of day now (0 to 23) in its time zone. */
export function hourIn(tz, now = new Date()) {
  try { const v = +new Intl.DateTimeFormat('en-US', { timeZone: tz || undefined, hour: 'numeric', hourCycle: 'h23' }).format(now); return Number.isFinite(v) ? v % 24 : null; } catch { return null; }
}
/** A row whose today reads $0 and whose read looks stalled (todayMissing on the probe reads.js took): said as "No
    sales read yet", never a bare $0 (audit 12-06, Yak). A $0 with no probe (none read) stays $0. */
export function todayUnread(r, now = new Date()) {
  const t = okv(r.metrics.today);
  if (t !== 0 || !r.probe) return false;
  return todayMissing({ sales: 0, hours: r.probe.hours, spend: r.probe.spend, nowHour: hourIn(r.tz, now) });
}
const SPEND_NAME = { amazon: 'Amazon ads', pinterest: 'Pinterest', tiktok: 'TikTok', microsoft: 'Microsoft', bing: 'Microsoft',
  snapchat: 'Snapchat', reddit: 'Reddit', extra: 'Custom ad spend' };
/** Every spend inside a brand's ad spend that is not Meta or Google (the adSpend breakdown rows), named under the
    number so a brand whose spend is mostly Amazon ads (Veterinary Formula: $20,337 of $23,763 on Dec 6, Meta $631,
    Pinterest $685) is not read as Meta. -> [{ id, name, value }], biggest first. */
export function otherSpend(m) {
  const rows = m && m.breakdown && Array.isArray(m.breakdown.rows) ? m.breakdown.rows : [];
  return rows.filter(x => x && x.id !== 'meta' && x.id !== 'google' && ok(x.value) && x.value > 0)
    .map(x => ({ id: x.id, name: SPEND_NAME[x.id] || x.label || x.id, value: +x.value })).sort((a, b) => b.value - a.value);
}
/** The line under a spend number: "incl. Amazon ads $20,337, Pinterest $685", or null. money: the formatter. */
export function otherSpendLine(m, money) {
  const o = otherSpend(m);
  return o.length ? 'incl. ' + o.map(x => x.name + ' ' + money(x.value)).join(', ') : null;
}
