/* BUYING CHECK-IN STEP 6: GOOGLE AND TIKTOK (2026-12-17, Cole: "one page, a short block per channel").
 * Same page, same goal, same steps as Meta: a call per Google campaign on Triple Whale's last platform click credit
 * (google.js adsCredit, never Google's own conversions) against Google's own spend, 7 days. A channel with nothing to do
 * is one line. TikTok: one line of its spend (no TikTok calls yet: no per-campaign Triple Whale credit).
 * The Yes goes through /api/google/write (google.write: check, then write; Change Log). No em or en dashes. */
import { STEP, MISS, AT, THIN_X, MIN_SALES } from './buyingcalls.js';

const num = v => (v == null || v === '' || !Number.isFinite(+v) ? null : +v);
const usd = v => `$${Math.round(v).toLocaleString('en-US')}`;
const r5 = v => Math.round(v / 5) * 5;
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

/** Pure. campaigns = adsReport rows (7 days), credit = adsCredit campaigns [{id, revenue, purchases}], G = goalFor.
 *  -> [{ id, name, type, budget, spend, sales, revenue, cpa, roas, thin, call: { kind, line, why, write? } }] */
export function googleCalls(campaigns, credit, G, { moved = new Set() } = {}) {
  const C = new Map((credit || []).map(c => [String(c.id), c]));
  const line = num(G && G.cpaLine), minStep = num(G && G.minStep) || 20;
  return (campaigns || []).filter(c => String(c.status || '').toUpperCase() === 'ENABLED' && c.spend > 0).map(c => {
    const k = C.get(String(c.id)) || {}, sales = +k.purchases || 0, revenue = +k.revenue || 0, spend = +c.spend || 0;
    const cpa = sales > 0 ? spend / sales : null, roas = spend > 0 ? revenue / spend : null;
    const thin = !(line > 0) || spend < THIN_X * line;
    const ratio = !(G && G.goal > 0) ? null : G.measure === 'roas' ? (roas != null ? roas / G.goal : null) : (sales > 0 && line > 0 ? line / cpa : 0);
    const base = { id: String(c.id), name: c.name, type: c.type || null, budget: num(c.budget), spend, sales, revenue, cpa, roas, thin };
    const read = `${usd(spend)} spent, ${plural(Math.round(sales * 10) / 10, 'sale')}${cpa != null ? `, CPA ${usd(cpa)}` : ''}${roas != null && revenue > 0 ? `, ${roas.toFixed(2)}x` : ''} over 7 days`;
    const goalSay = G && G.says ? G.says : 'No goal set';
    if (G && G.handsOff) return { ...base, call: { kind: 'none', line: 'Hands off: read only.', why: `${read}. ${goalSay}.` } };
    if (G && G.measure === 'ncpa') return { ...base, call: { kind: 'none', line: 'Judged on new customers, which Google does not show per campaign. Read only.', why: read } };
    if (ratio == null) return { ...base, call: { kind: 'none', line: 'No call: no goal set.', why: read } };
    if (moved.has(String(c.id))) return { ...base, call: { kind: 'none', line: 'Budget changed in the last day. Wait for it to show.', why: `${read}. ${goalSay}.` } };
    if (thin) return { ...base, call: { kind: 'none', line: 'Too little spend to judge.', why: `${read}. ${goalSay}.` } };
    const budget = num(c.budget), noBudget = !(budget > 0) || !!c.budget_shared;
    if (ratio >= AT && sales >= MIN_SALES && !noBudget) {
      const to = r5(budget * (1 + STEP));
      if (to - budget >= minStep) return { ...base, call: { kind: 'raise', line: `Raise ${usd(budget)} to ${usd(to)} a day`, why: `${read}. ${goalSay}.`, write: { kind: 'budget', object: String(c.id), amount: to, from: budget } } };
    }
    if (ratio < MISS && spend >= 3 * line) {
      const to = noBudget ? 0 : r5(budget * (1 - STEP));
      if (!noBudget && budget - to >= minStep && to > 0 && !(G && G.noCuts)) return { ...base, call: { kind: 'cut', line: `Cut ${usd(budget)} to ${usd(to)} a day`, why: `${read}. Over 1.5x the goal. ${goalSay}.`, write: { kind: 'budget', object: String(c.id), amount: to, from: budget } } };
      return { ...base, call: { kind: 'fix', line: `Missing the goal${G && G.noCuts ? '. Cuts are held for this brand' : ', and the budget is too small to cut'}. ${/SEARCH/.test(String(c.type || '')) ? 'Look at its search terms.' : 'Look at its ads and who it reaches.'}`, why: `${read}. ${goalSay}.` } };
    }
    return { ...base, call: { kind: 'none', line: ratio >= AT ? 'On goal. Nothing to do.' : 'Near goal. Nothing to do.', why: `${read}. ${goalSay}.` } };
  }).sort((a, b) => (b.call.kind !== 'none') - (a.call.kind !== 'none') || b.spend - a.spend);
}

/** One block per channel the brand runs. deps = { adsReport, adsCredit, tiktokReport }. A channel the brand does not
 *  run (not linked) is left out. */
export async function buildOther(env, act, G, today, addDays, deps, { moved } = {}) {
  const from = addDays(today, -7), to = addDays(today, -1), errors = [], out = [];
  const rep = await deps.adsReport(env, act, from, to).catch(e => ({ error: e.message }));
  if (rep && rep.error === 'not_linked') { /* no Google */ }
  else if (!rep || rep.error) out.push({ key: 'google', name: 'Google', error: String((rep && rep.error) || 'not read'), rows: [] });
  else {
    const cr = await deps.adsCredit(env, act, from, to, 'lastPlatformClick').catch(e => ({ error: e.message }));
    if (cr && cr.error) errors.push(`Google credit: ${cr.error}`);
    const rows = googleCalls(rep.campaigns, cr && !cr.error ? cr.campaigns : [], G, { moved });
    const need = rows.filter(r => r.call.kind !== 'none').length, spend = rows.reduce((s, r) => s + r.spend, 0);
    out.push({ key: 'google', name: 'Google', rows, need, credit_missing: !!(cr && cr.error),
      line: need ? `${plural(need, 'campaign')} ${need === 1 ? 'needs' : 'need'} a look.` : `${plural(rows.length, 'campaign')}, ${usd(spend)} over 7 days. Nothing to do.` });
  }
  const tk = deps.tiktokReport ? await deps.tiktokReport(env, act, from, to).catch(e => ({ error: e.message })) : { error: 'not_linked' };
  if (tk && ['not_linked', 'not_connected'].includes(tk.error)) { /* no TikTok */ }
  else if (!tk || tk.error) out.push({ key: 'tiktok', name: 'TikTok', error: String((tk && tk.error) || 'not read'), rows: [] });
  else {
    const spend = (tk.campaigns || []).reduce((s, c) => s + (+c.spend || 0), 0), live = (tk.campaigns || []).filter(c => c.spend > 0).length;
    out.push({ key: 'tiktok', name: 'TikTok', rows: [], need: 0, line: `${plural(live, 'campaign')}, ${usd(spend)} over 7 days. No TikTok calls yet.` });
  }
  return { part: 'other', act_id: act, from, to, channels: out, errors };
}
