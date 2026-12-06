/* Agency > Money, sample world only. Two months of economics for four sample brands (Fairway Supply has no money
   in, Copper Kettle Pets has no Asana project), team costs set, one payer not matched, AI not tied to a client.
   Billing: three linked retainers and one brand with no subscription linked; the other brands are not linked either.
   Every name and number is invented. Amounts in billing answers are cents, as the worker sends them. */

const BRAND = { brand_northlake_golf: 'Northlake Golf', brand_harbor_and_pine: 'Harbor & Pine', brand_copper_kettle_pets: 'Copper Kettle Pets', brand_fairway_supply: 'Fairway Supply' };
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const prev = m => { const y = +m.slice(0, 4), n = +m.slice(5, 7); return n === 1 ? (y - 1) + '-12' : y + '-' + String(n - 1).padStart(2, '0'); };
const label = m => MONTHS[+m.slice(5, 7) - 1] + ' ' + m.slice(0, 4);
const r2 = n => Math.round(n * 100) / 100;

/* [brand, revenue, tasks, hours, team cost, ai parts { strategist, ideas, studio, tagging, client_ask }] */
const BOOK = {
  current: [
    ['brand_northlake_golf', 4500, 38, 61.5, 2150, { strategist: 18.4, ideas: 6.2, studio: 22.5, tagging: 3.1, client_ask: 1.2 }],
    ['brand_harbor_and_pine', 3000, 22, 35.2, 1240, { strategist: 9.8, ideas: 2.4, studio: 11.0, tagging: 1.6, client_ask: 0 }],
    ['brand_copper_kettle_pets', 2500, 0, 0, 0, { strategist: 7.1, ideas: 1.9, studio: 4.4, tagging: 0.9, client_ask: 0.4 }],
    ['brand_fairway_supply', 0, 9, 14.0, 520, { strategist: 3.2, ideas: 0, studio: 6.5, tagging: 0.4, client_ask: 0 }],
  ],
  last: [
    ['brand_northlake_golf', 4500, 51, 78.0, 2780, { strategist: 24.6, ideas: 8.1, studio: 31.0, tagging: 4.2, client_ask: 2.0 }],
    ['brand_harbor_and_pine', 3000, 30, 46.0, 1630, { strategist: 12.2, ideas: 3.0, studio: 14.8, tagging: 2.1, client_ask: 0.6 }],
    ['brand_copper_kettle_pets', 2500, 0, 0, 0, { strategist: 8.0, ideas: 2.2, studio: 5.1, tagging: 1.0, client_ask: 0 }],
    ['brand_fairway_supply', 0, 14, 21.0, 760, { strategist: 4.0, ideas: 0, studio: 8.2, tagging: 0.6, client_ask: 0 }],
  ],
};

function rowOf([brand, revenue, tasks, hours, team, ai]) {
  const aiCost = r2(Object.values(ai).reduce((s, v) => s + v, 0));
  const margin = r2(revenue - team - aiCost);
  return { brand, name: BRAND[brand], revenue, tasks, hours, team_cost: team, ai_cost: aiCost, ai, margin,
    margin_pct: revenue > 0 ? Math.round(margin / revenue * 1000) / 10 : null, per_hour: hours > 0 && revenue > 0 ? r2(revenue / hours) : null,
    asana: brand !== 'brand_copper_kettle_pets' };
}

function sentenceOf(rows) {
  if (!rows.length) return 'Nothing was paid, done or spent on AI for a client this month.';
  const best = rows.filter(r => r.per_hour != null).sort((a, b) => b.per_hour - a.per_hour)[0];
  const worst = rows.slice().sort((a, b) => a.margin - b.margin)[0];
  return `${best.name} earns the most per hour of team time (about $${Math.round(best.per_hour)} an hour); ${worst.name} lost about $${Math.round(-worst.margin).toLocaleString('en-US')} after team time and AI.`;
}

/** The economics answer for a month (the worker's shape). thisMonth: 'YYYY-MM' today. */
export function sampleEconomics(month, thisMonth) {
  const months = []; for (let x = thisMonth, i = 0; i < 13; i++, x = prev(x)) months.push({ id: x, label: label(x) + (x === thisMonth ? ' (so far)' : '') });
  const which = month === thisMonth ? 'current' : month === prev(thisMonth) ? 'last' : null;
  const rows = which ? BOOK[which].map(rowOf).sort((a, b) => b.revenue - a.revenue || b.tasks - a.tasks) : [];
  const sum = k => r2(rows.reduce((s, r) => s + (r[k] || 0), 0));
  const unmatched = which === 'current' ? [{ name: 'Lakeview Holdings LLC', amount: 1200 }] : [];
  return {
    month, label: label(month), current: month === thisMonth, months, rows,
    totals: { revenue: sum('revenue'), team_cost: sum('team_cost'), ai_cost: sum('ai_cost'), margin: sum('margin'), tasks: rows.reduce((s, r) => s + r.tasks, 0), hours: Math.round(rows.reduce((s, r) => s + r.hours, 0) * 10) / 10 },
    people: [
      { gid: 'p1', name: 'Riley Chen', tasks: which === 'last' ? 48 : 36, cost: 3200, hours: 160, set: true, brands: null, by_brand: {} },
      { gid: 'p2', name: 'Jordan Lee', tasks: which === 'last' ? 47 : 33, cost: 2600, hours: 160, set: true, brands: null, by_brand: {} },
    ],
    people_set: true,
    sentence: sentenceOf(rows),
    unmatched, map: {}, brands: Object.entries(BRAND).map(([id, name]) => ({ id, name })),
    ledger: { ok: true, error: null, frozen: which === 'last', revenue: which ? sum('revenue') + unmatched.reduce((s, u) => s + u.amount, 0) : 0 },
    ai_unassigned: which === 'current' ? 4.75 : which === 'last' ? 6.3 : 0, asana_errors: [], hours_default: 160,
    model: 'Estimate. Each person\'s monthly cost and hours are split across clients by their share of the Asana tasks they finished or moved that month in each client\'s project.',
  };
}

/* dates from local date parts (never toISOString, which flips the day near midnight away from UTC) */
const ymd = t => t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0');
const addDays = (d, n) => ymd(new Date(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10) + n, 12));
/** Today in this browser, from local date parts: the sample world and the page agree on the day. */
export const localToday = (now = Date.now()) => ymd(new Date(now));
/** The billing answer for one brand (the worker's shape). today: 'YYYY-MM-DD'. */
export function sampleBilling(act, today) {
  const sub = (amount, { status = 'active', collection = 'charge_automatically', card = true, inDays, customer }) => ({
    ok: true, act, sub: 'sub_sample_' + act.slice(6), known: true,
    billing: { sub: 'sub_sample_' + act.slice(6), status, customer: 'cus_sample', customer_name: customer, customer_email: null, amount, currency: 'usd', interval: 'month',
      collection, card_on_file: card, period_start: addDays(today, inDays - 30), period_end: addDays(today, inDays), trial_end: null,
      billing_day: +addDays(today, inDays).slice(8, 10), next_invoice: { date: addDays(today, inDays) + 'T15:00:00.000Z', amount_due: amount, items: [{ text: 'Monthly retainer', amount }] },
      schedule: null, cancel_at: null },
  });
  if (act === 'brand_northlake_golf') return sub(450000, { inDays: 4, customer: 'Northlake Golf' });
  if (act === 'brand_harbor_and_pine') return sub(300000, { inDays: 14, collection: 'send_invoice', card: false, customer: 'Harbor & Pine' });
  if (act === 'brand_copper_kettle_pets') return sub(250000, { status: 'past_due', inDays: 22, card: false, customer: 'Copper Kettle Pets' });
  return { ok: true, act, sub: null, known: false };
}
