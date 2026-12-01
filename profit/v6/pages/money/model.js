/* Agency > Money: the pure model (no DOM, no network; tests/money.mjs). Owner only, read only.
     canSeeMoney(session)          the real owner, not See as client
     TABS, tabOf(id)               Billing | Margin (?tab=)
     monthOptions(econ, month)     the month picker from the answer's months ("November so far" for the current one)
     strip(econ)                   Money in, Team cost (Estimate), AI cost, Margin $ and %. A number that cannot be
                                   read is a state, never $0 or 100%.
     trust(econ)                   the chips for a gap only: unmatched payers, Asana not read, people with no cost
     marginTable(econ)             rows + "AI not tied to a client" + the totals row, checked with addsUp
     billingRows(brands, answers)  one row per brand; amounts from cents to dollars; not linked = a dash
     upcoming(rows, today, days)   next invoices in the next 30 days, and MRR */

import { addsUp } from '../../kit/layout.js';
import { money } from '../../fmt.js';
import { localDate } from '../../window.js';

export const TABS = [{ id: 'billing', label: 'Billing' }, { id: 'margin', label: 'Margin' }];
export const tabOf = id => (TABS.some(t => t.id === id) ? id : TABS[0].id);
export const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

/** Only the real owner sees the page. A teammate, a client and the owner in See as client do not. */
export const canSeeMoney = s => !!s && s.realRole === 'owner' && s.role === 'owner' && !s.asClient;

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const monthName = m => (MONTH_RE.test(String(m)) ? MONTHS[+m.slice(5, 7) - 1] + ' ' + m.slice(0, 4) : String(m || ''));
/** The month picker. The current month reads "<Month> so far". The asked month is always in the list. */
export function monthOptions(econ, month) {
  const list = Array.isArray(econ && econ.months) ? econ.months : [];
  const out = list.filter(x => x && MONTH_RE.test(x.id)).map(x => ({ value: x.id, label: /\(so far\)/.test(String(x.label || '')) ? MONTHS[+x.id.slice(5, 7) - 1] + ' so far' : monthName(x.id) }));
  if (MONTH_RE.test(String(month)) && !out.some(o => o.value === month)) out.unshift({ value: month, label: monthName(month) });
  return out;
}

const num = v => (v != null && v !== '' && isFinite(+v) ? +v : null);
const r2 = n => Math.round(n * 100) / 100;
const ledgerOk = econ => !(econ && econ.ledger && econ.ledger.ok === false);
/* team cost counts as not set only when the worker says none is set AND the team cost total is 0 */
const peopleSet = econ => !!(econ && (econ.people_set || (num(econ.totals && econ.totals.team_cost) || 0) > 0));

/** The totals strip. -> { money_in, team, ai, margin, margin_pct, ledger, people } with null where it cannot be read. */
export function strip(econ) {
  const t = (econ && econ.totals) || {};
  const led = ledgerOk(econ), ppl = peopleSet(econ);
  const ai = r2((num(t.ai_cost) || 0) + (num(econ && econ.ai_unassigned) || 0));
  const moneyIn = led ? num(t.revenue) : null;
  const team = ppl ? num(t.team_cost) : null;
  const margin = moneyIn != null && team != null ? r2(moneyIn - team - ai) : null;
  return {
    money_in: moneyIn, team, ai, margin,
    margin_pct: margin != null && moneyIn > 0 ? Math.round(margin / moneyIn * 1000) / 10 : null,
    ledger: led ? null : String((econ.ledger && econ.ledger.error) || 'The Ledger did not answer'),
    people: ppl,
    /* the words for a number that is not there */
    moneyInText: led ? null : 'Could not read the Ledger',
    teamText: ppl ? null : 'Not set',
    marginText: !led ? 'Could not read the Ledger' : !ppl ? 'Needs team cost' : null,
  };
}

/** The chips for a gap, only where there is one. -> [{ tone, text }] */
export function trust(econ) {
  const e = econ || {}, out = [];
  const un = Array.isArray(e.unmatched) ? e.unmatched : [];
  if (un.length) out.push({ tone: 'warn', id: 'unmatched', text: un.length + (un.length === 1 ? ' payer not matched to a client' : ' payers not matched to a client'), names: un.map(u => u.name + ' ' + money(u.amount)) });
  const asana = Array.isArray(e.asana_errors) ? e.asana_errors : [];
  if (asana.length) out.push({ tone: 'warn', id: 'asana', text: 'Asana not read for ' + asana.map(a => a.brand || 'a brand').join(', ') });
  const noAsana = (e.rows || []).filter(r => r.asana === false).map(r => r.name);
  if (noAsana.length) out.push({ tone: 'quiet', id: 'noasana', text: 'No Asana project: ' + noAsana.join(', ') });
  const noCost = (e.people || []).filter(p => !p.set && (p.tasks || 0) > 0).map(p => p.name);
  if (noCost.length) out.push({ tone: 'warn', id: 'nocost', text: noCost.length + (noCost.length === 1 ? ' person with no cost: ' : ' people with no cost: ') + noCost.join(', ') });
  return out;
}

/** Margin rows, the "AI not tied to a client" row, the totals row and the check that it adds up.
    Team cost and margin are null when no team cost is set; money in and margin are null when the Ledger is down. */
export function marginTable(econ) {
  const e = econ || {}, led = ledgerOk(e), ppl = peopleSet(e);
  const rows = (e.rows || []).map(r => {
    const rev = led ? num(r.revenue) : null, team = ppl ? num(r.team_cost) : null, ai = num(r.ai_cost) || 0;
    const margin = rev != null && team != null ? num(r.margin) : null;
    return { id: r.brand, name: r.name, revenue: rev, team_cost: team, ai_cost: ai, margin,
      margin_pct: margin != null ? num(r.margin_pct) : null, per_hour: rev != null ? num(r.per_hour) : null,
      hours: num(r.hours), tasks: num(r.tasks), ai: r.ai || {}, asana: r.asana !== false, noRevenue: rev === 0 };
  });
  const un = num(e.ai_unassigned) || 0;
  if (un > 0) rows.push({ id: '_ai', name: 'AI not tied to a client', revenue: led ? 0 : null, team_cost: ppl ? 0 : null, ai_cost: un, margin: led && ppl ? -un : null, margin_pct: null, per_hour: null, hours: null, tasks: null, ai: {}, unassigned: true });
  const t = e.totals || {};
  const total = { name: 'Total', revenue: led ? num(t.revenue) : null, team_cost: ppl ? num(t.team_cost) : null,
    ai_cost: r2((num(t.ai_cost) || 0) + un), margin: led && ppl && num(t.margin) != null ? r2(num(t.margin) - un) : null,
    hours: num(t.hours), tasks: num(t.tasks) };
  total.margin_pct = total.margin != null && total.revenue > 0 ? Math.round(total.margin / total.revenue * 1000) / 10 : null;
  const check = addsUp(rows, total, ['revenue', 'team_cost', 'ai_cost', 'margin'], Math.max(0.05, rows.length * 0.01));
  return { rows, total, check };
}

/* ---------- billing ---------- */
const STATUS = { active: ['good', 'Active'], trialing: ['quiet', 'Trial'], past_due: ['bad', 'Past due'], unpaid: ['bad', 'Unpaid'], canceled: ['quiet', 'Canceled'], incomplete: ['warn', 'Incomplete'], incomplete_expired: ['quiet', 'Expired'], paused: ['quiet', 'Paused'] };
export const statusOf = s => { const x = STATUS[s]; return x ? { tone: x[0], text: x[1] } : { tone: 'quiet', text: s ? String(s).replace(/_/g, ' ') : 'Unknown' }; };
/* Stripe sends UTC; the billing day is a Central day, so the invoice date is the Central day too */
export const BILLING_TZ = 'America/Chicago';
export const dayOf = iso => { const t = Date.parse(iso); return isFinite(t) ? localDate(BILLING_TZ, t) : String(iso || '').slice(0, 10); };
const dollars = c => (num(c) == null ? null : r2(num(c) / 100));

/** One row per brand. answers: { [brandId]: { state: 'ok'|'error', data, error } }.
    state: 'ok' (linked), 'none' (no subscription linked: every cell a dash), 'error' (the read failed). */
export function billingRows(brands, answers = {}) {
  return (brands || []).map(b => {
    const a = answers[b.id];
    const base = { id: b.id, name: b.name };
    if (!a) return { ...base, state: 'loading' };
    if (a.state === 'error') return { ...base, state: 'error', error: a.error || 'Could not read billing' };
    const d = a.data || {};
    if (!d.known || !d.billing) return { ...base, state: 'none' };
    const bi = d.billing;
    return { ...base, state: 'ok', customer: bi.customer_name || null, retainer: dollars(bi.amount), interval: bi.interval || 'month', status: bi.status || null,
      collection: bi.collection === 'send_invoice' ? 'Invoice' : bi.collection === 'charge_automatically' ? 'Auto charge' : null,
      card: !!bi.card_on_file, billing_day: num(bi.billing_day), cancel_at: bi.cancel_at || null,
      next: bi.next_invoice && bi.next_invoice.date ? { date: dayOf(bi.next_invoice.date), amount: dollars(bi.next_invoice.amount_due) } : null };
  });
}

const LIVE = new Set(['active', 'trialing', 'past_due']);
const dayDiff = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 864e5);
/** The money coming in: next invoices dated today to today + days, and MRR (live subscriptions, a yearly one as 1/12). */
export function upcoming(rows, today, days = 30) {
  const ok = (rows || []).filter(r => r.state === 'ok');
  const list = ok.filter(r => r.next && r.next.amount != null && dayDiff(today, r.next.date) >= 0 && dayDiff(today, r.next.date) <= days)
    .map(r => ({ id: r.id, name: r.name, date: r.next.date, amount: r.next.amount })).sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name));
  const mrr = r2(ok.filter(r => LIVE.has(r.status) && r.retainer != null).reduce((s, r) => s + (r.interval === 'year' ? r.retainer / 12 : r.interval === 'week' ? r.retainer * 52 / 12 : r.retainer), 0));
  return { list, total: r2(list.reduce((s, x) => s + x.amount, 0)), mrr, linked: ok.length, days };
}
