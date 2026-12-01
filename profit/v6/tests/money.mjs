// node tests/money.mjs (from profit/v6). Agency > Money (pages/money): the economics read always carries month; the
// totals row is the rows plus AI not tied to a client and adds up; a margin that cannot be worked out is a dash, and
// no team cost reads "Needs team cost", never 100%; the Ledger down is a state, never $0; no billing read carries sub;
// a teammate, a client and See as client get the owner state with zero reads; Money is not in the team's menu; the
// sample world lives in pages/money/sample.js only; no innerHTML; the page has no load().
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ok, done, useFixtures } from './_fixtures.mjs';
import { setReader, resetCache } from '../data.js';
import { session, setSession } from '../session.js';
import { menuFor, lineOf, canOpen } from '../menu.js';
import { BUILT } from '../router.js';
import { canSeeMoney, monthOptions, strip, trust, marginTable, billingRows, upcoming, tabOf, dayOf, MONTH_RE } from '../pages/money/model.js';
import { economicsFor, billingFor, moneyRead, billingBrands, econPath, billingPath, oldestAsOf } from '../pages/money/reads.js';
import { sampleEconomics, sampleBilling } from '../pages/money/sample.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR = path.join(ROOT, 'pages', 'money');
const src = f => fs.readFileSync(path.join(DIR, f), 'utf8');
const noComments = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"\w])\/\/[^\n]*/g, '$1');
const MONTH = '2026-11', NOW = Date.parse('2026-11-20T18:00:00Z');

await useFixtures();
const owner = session().me;
const asRole = (role, asClient = false) => setSession({ me: { ...owner, role }, asClient });

/* a reader that is not the sample world: every path asked for is kept */
let seen = [];
function realReader(answer = p => (p.startsWith('/api/agency/economics') ? sampleEconomics(MONTH, '2026-12') : sampleBilling(new URLSearchParams(p.split('?')[1]).get('act'), '2026-11-20'))) {
  seen = [];
  setReader(async (p, { worker }) => { seen.push(worker + ' ' + p); return answer(p); });
  resetCache();
}

await ok('the guard: only the real owner, never See as client', () => {
  asRole('owner'); assert.equal(canSeeMoney(session()), true);
  asRole('team'); assert.equal(canSeeMoney(session()), false);
  asRole('client'); assert.equal(canSeeMoney(session()), false);
  asRole('owner', true); assert.equal(canSeeMoney(session()), false, 'See as client');
  asRole('owner');
});
await ok('a teammate, a client and See as client: the owner state and zero reads', async () => {
  realReader();
  for (const [role, as] of [['team', false], ['client', false], ['owner', true]]) {
    asRole(role, as);
    for (const tab of ['billing', 'margin']) assert.deepEqual(await moneyRead(session(), { month: MONTH, tab }), { refused: true });
  }
  assert.deepEqual(seen, []);
  asRole('owner');
});
await ok('Money is not in the team\'s menu and the router opens it for the owner only', () => {
  const lines = (view, role) => menuFor(view, role).flatMap(g => g.lines).map(l => l.id);
  assert.ok(!lines('agency', 'team').includes('money'));
  assert.ok(!lines('brand', 'team').includes('money'));
  assert.ok(lines('agency', 'owner').includes('money'));
  assert.equal(canOpen(lineOf('money'), 'team'), false);
  assert.equal(canOpen(lineOf('money'), 'client'), false);
  assert.ok(BUILT.has('money/index'));
});
await ok('the economics read always sends month, to the account-health worker', async () => {
  asRole('owner'); realReader();
  await economicsFor(MONTH, { now: NOW });
  await moneyRead(session(), { month: '2026-10', tab: 'margin', now: NOW });
  const econ = seen.filter(s => s.includes('/api/agency/economics'));
  assert.equal(econ.length, 2);
  for (const s of econ) { assert.match(s, /^ah \/api\/agency\/economics\?month=\d{4}-\d{2}$/); }
  assert.equal(econPath(MONTH), '/api/agency/economics?month=2026-11');
  await assert.rejects(economicsFor(undefined), /month/i);
  await assert.rejects(economicsFor('last'), /month/i);
  assert.equal(seen.filter(s => s.includes('/api/agency/economics')).length, 2, 'a read with no month is never sent');
  assert.ok(!seen.some(s => s.includes('/api/new-client/billing')), 'the Margin tab reads no billing');
});
await ok('no billing read carries sub; one per brand, three at a time', async () => {
  asRole('owner');
  let open = 0, most = 0;
  seen = [];
  setReader(async (p, { worker }) => {
    seen.push(worker + ' ' + p); open++; most = Math.max(most, open);
    await new Promise(r => setTimeout(r, 5)); open--;
    return p.startsWith('/api/agency/economics') ? sampleEconomics(MONTH, '2026-12') : sampleBilling(new URLSearchParams(p.split('?')[1]).get('act'), '2026-11-20');
  });
  resetCache();
  const got = {};
  const d = await moneyRead(session(), { month: MONTH, tab: 'billing', now: NOW, onBilling: (id, a) => { got[id] = a; } });
  const bill = seen.filter(s => s.includes('/api/new-client/billing'));
  assert.equal(bill.length, billingBrands(session()).length);
  assert.ok(bill.length >= 4);
  for (const s of bill) { assert.ok(!/[?&]sub=/.test(s), s); assert.match(s, /^ah \/api\/new-client\/billing\?act=brand_[a-z_]+$/); }
  assert.ok(most - 1 <= 3, 'at most three billing reads at a time (plus the economics read)');
  assert.deepEqual(Object.keys(got).sort(), billingBrands(session()).map(b => b.id).sort());
  assert.ok(d.billing && d.econ);
  assert.equal(billingPath('brand_northlake_golf'), '/api/new-client/billing?act=brand_northlake_golf');
  /* the source never builds sub into a path */
  for (const f of fs.readdirSync(DIR)) assert.ok(!/sub=/.test(noComments(src(f)).replace(/sub_sample_/g, '')), f + ' builds a sub= path');
});
await ok('a 200 answer with an error is the server\'s words, never a number', async () => {
  asRole('owner');
  realReader(p => (p.startsWith('/api/agency') ? { error: 'Agency economics is the owner\'s page.' } : { error: 'Stripe did not answer' }));
  await assert.rejects(economicsFor(MONTH), /owner's page/);
  const b = await billingFor('brand_northlake_golf');
  assert.equal(b.state, 'error'); assert.match(b.error, /Stripe did not answer/);
  realReader(() => { throw new Error('HTTP 502'); });
  const b2 = await billingFor('brand_harbor_and_pine');
  assert.equal(b2.state, 'error');
  assert.equal(billingRows([{ id: 'brand_harbor_and_pine', name: 'Harbor & Pine' }], { brand_harbor_and_pine: b2 })[0].state, 'error');
});

await ok('the totals row is the rows plus AI not tied to a client, and it adds up', () => {
  for (const m of [MONTH, '2026-10']) {
    const e = sampleEconomics(m, MONTH);
    const t = marginTable(e);
    assert.ok(e.ai_unassigned > 0);
    const un = t.rows.find(r => r.unassigned);
    assert.ok(un, 'the AI not tied to a client row');
    assert.equal(un.name, 'AI not tied to a client');
    const sum = k => Math.round(t.rows.reduce((s, r) => s + (r[k] || 0), 0) * 100) / 100;
    assert.equal(t.total.ai_cost, Math.round((e.totals.ai_cost + e.ai_unassigned) * 100) / 100);
    for (const k of ['revenue', 'team_cost', 'ai_cost', 'margin']) assert.ok(Math.abs(sum(k) - t.total[k]) < 0.05, k);
    assert.equal(t.check.ok, true);
    assert.equal(strip(e).ai, t.total.ai_cost, 'the strip AI cost is the table total');
    assert.equal(strip(e).margin, t.total.margin, 'the strip margin is the table total');
  }
  /* a totals row that does not match its rows is caught */
  const e = sampleEconomics(MONTH, MONTH);
  const bad = marginTable({ ...e, totals: { ...e.totals, revenue: e.totals.revenue + 500 } });
  assert.equal(bad.check.ok, false);
  assert.equal(bad.check.off[0].key, 'revenue');
});
await ok('a margin that cannot be worked out is a dash; no team cost reads "Needs team cost", never 100%', () => {
  const e = sampleEconomics(MONTH, MONTH);
  const t = marginTable(e);
  const none = t.rows.find(r => r.id === 'brand_fairway_supply');
  assert.equal(none.revenue, 0); assert.equal(none.margin_pct, null); assert.equal(none.per_hour, null);
  const unset = { ...e, people_set: false, totals: { ...e.totals, team_cost: 0 }, rows: e.rows.map(r => ({ ...r, team_cost: 0, margin: r.revenue - r.ai_cost, margin_pct: r.revenue > 0 ? 99.5 : null })) };
  const s = strip(unset);
  assert.equal(s.team, null); assert.equal(s.teamText, 'Not set');
  assert.equal(s.margin, null); assert.equal(s.margin_pct, null); assert.equal(s.marginText, 'Needs team cost');
  const u = marginTable(unset);
  for (const r of u.rows) { assert.equal(r.margin, null); assert.equal(r.margin_pct, null); assert.equal(r.team_cost, null); }
  assert.equal(u.total.margin, null); assert.equal(u.total.margin_pct, null);
  assert.ok(![s.margin_pct, u.total.margin_pct, ...u.rows.map(r => r.margin_pct)].some(v => v != null), 'never a margin percent, so never 100%');
  /* the page draws a null as a dash */
  assert.match(src('index.js'), /v == null\s*\n?\s*\? h\('td', \{ class: 'nil'[^)]*\}, '-'\)/);
});
await ok('the Ledger down is a state, never $0', () => {
  const e = { ...sampleEconomics(MONTH, MONTH), ledger: { ok: false, error: 'Ledger timed out', frozen: false, revenue: null } };
  e.rows = e.rows.map(r => ({ ...r, revenue: 0, margin: -r.team_cost - r.ai_cost, margin_pct: null }));
  e.totals = { ...e.totals, revenue: 0 };
  const s = strip(e);
  assert.equal(s.money_in, null); assert.equal(s.moneyInText, 'Could not read the Ledger');
  assert.equal(s.margin, null); assert.equal(s.marginText, 'Could not read the Ledger');
  assert.equal(s.ledger, 'Ledger timed out');
  const t = marginTable(e);
  for (const r of t.rows) { assert.equal(r.revenue, null); assert.equal(r.margin, null); }
  assert.equal(t.total.revenue, null);
  assert.equal(s.ai > 0, true, 'AI cost still reads');
});
await ok('trust chips only where there is a gap', () => {
  const e = sampleEconomics(MONTH, MONTH);
  const ids = trust(e).map(c => c.id);
  assert.ok(ids.includes('unmatched'));
  assert.ok(ids.includes('noasana'));
  assert.ok(!ids.includes('asana') && !ids.includes('nocost'));
  const clean = { ...e, unmatched: [], rows: e.rows.map(r => ({ ...r, asana: true })), asana_errors: [], people: e.people.map(p => ({ ...p, set: true })) };
  assert.deepEqual(trust(clean), []);
  const gaps = { ...clean, asana_errors: [{ brand: 'Northlake Golf', error: 'x' }], people: [{ name: 'Avery Stone', set: false, tasks: 4 }] };
  assert.deepEqual(trust(gaps).map(c => c.id), ['asana', 'nocost']);
});
await ok('the month picker: the current month reads "<Month> so far", the asked month is always there', () => {
  const e = sampleEconomics('2026-11', '2026-12');
  const o = monthOptions(e, '2026-11');
  assert.equal(o[0].value, '2026-12'); assert.equal(o[0].label, 'December so far');
  assert.equal(o.find(x => x.value === '2026-11').label, 'November 2026');
  assert.equal(o.length, 13);
  assert.equal(monthOptions(null, '2026-05')[0].label, 'May 2026');
  assert.equal(tabOf('margin'), 'margin'); assert.equal(tabOf('x'), 'billing');
  /* the two sample months differ */
  assert.notEqual(sampleEconomics('2026-11', '2026-12').totals.margin, sampleEconomics('2026-12', '2026-12').totals.margin);
});
await ok('billing rows: cents to dollars, not linked is a dash, Upcoming money and MRR', () => {
  const brands = ['brand_northlake_golf', 'brand_harbor_and_pine', 'brand_copper_kettle_pets', 'brand_summit_sticks'].map(id => ({ id, name: id }));
  const today = '2026-11-20';
  const answers = Object.fromEntries(brands.map(b => [b.id, { state: 'ok', data: sampleBilling(b.id, today) }]));
  const rows = billingRows(brands, answers);
  assert.deepEqual(rows.map(r => r.state), ['ok', 'ok', 'ok', 'none']);
  assert.equal(rows[0].retainer, 4500); assert.equal(rows[0].card, true); assert.equal(rows[0].collection, 'Auto charge');
  assert.equal(rows[1].collection, 'Invoice'); assert.equal(rows[1].card, false);
  assert.equal(rows[0].next.amount, 4500); assert.equal(rows[0].next.date, '2026-11-24');
  assert.equal(rows[3].retainer, undefined, 'a brand with no subscription has no numbers');
  const up = upcoming(rows, today, 30);
  assert.deepEqual(up.list.map(x => x.id), ['brand_northlake_golf', 'brand_harbor_and_pine', 'brand_copper_kettle_pets']);
  assert.equal(up.total, 10000);
  assert.equal(up.mrr, 10000, 'active, trial and past due');
  assert.equal(upcoming(rows, today, 10).list.length, 1);
  assert.equal(billingRows(brands, {})[0].state, 'loading');
});

/* ---------- review fixes ---------- */
await ok('the next invoice day is the Central day, not the UTC date (and counts inside 30 days)', () => {
  const today = '2026-11-14';
  const b = sampleBilling('brand_northlake_golf', today);
  b.billing.next_invoice.date = '2026-12-15T01:00:00Z';
  const rows = billingRows([{ id: 'brand_northlake_golf', name: 'Northlake Golf' }], { brand_northlake_golf: { state: 'ok', data: b } });
  assert.equal(rows[0].next.date, '2026-12-14');
  const up = upcoming(rows, today, 30);
  assert.deepEqual(up.list.map(x => x.date), ['2026-12-14'], 'Dec 14 is 30 days out: inside');
  assert.equal(dayOf('2026-12-15T07:00:00Z'), '2026-12-15');
});
await ok('Refresh: the worker reads again (&fresh=1), and a later redraw shows the new numbers', async () => {
  asRole('owner');
  /* a fake worker: its numbers change once a &fresh=1 read has happened (the Ledger read again) */
  let revenue = 1000;
  realReader(p => {
    if (p.includes('&fresh=1')) revenue = 2500;
    return { ...sampleEconomics(MONTH, '2026-12'), totals: { ...sampleEconomics(MONTH, '2026-12').totals, revenue } };
  });
  const first = await moneyRead(session(), { month: MONTH, tab: 'margin' });
  assert.equal(first.econ.totals.revenue, 1000);
  seen = [];
  const refreshed = await moneyRead(session(), { month: MONTH, tab: 'margin', fresh: true });
  assert.deepEqual(seen, ['ah /api/agency/economics?month=2026-11&fresh=1', 'ah /api/agency/economics?month=2026-11'], '&fresh=1, then the plain path read new');
  assert.equal(refreshed.econ.totals.revenue, 2500);
  /* a redraw (a tab switch, Suggestions, a month switch back) is a plain read: it shows the Refresh numbers */
  seen = [];
  const redraw = await moneyRead(session(), { month: MONTH, tab: 'margin' });
  assert.equal(redraw.econ.totals.revenue, 2500);
  assert.equal(strip(redraw.econ).money_in, 2500);
  assert.ok(!seen.some(s => s.includes('fresh=1')), 'a redraw never asks the worker to read again');
  assert.equal(econPath(MONTH, { fresh: true }), '/api/agency/economics?month=2026-11&fresh=1');
});
await ok('billing carries its read time; an answer older than 30 minutes is read again fresh; the oldest is stamped', async () => {
  asRole('owner');
  const b = await billingFor('brand_northlake_golf');
  assert.ok(b.asOf, 'asOf on a billing answer');
  assert.equal(oldestAsOf({ a: { asOf: 300 }, b: { asOf: 100 }, c: { asOf: null }, d: { asOf: 200 } }), 100);
  assert.equal(oldestAsOf({}), null);
  assert.match(src('reads.js'), /Date\.now\(\) - r\.asOf > BILLING_MAX_AGE\) r = await load\(billingPath\(act\), 'ah', \{ maxAge: BILLING_MAX_AGE, fresh: true \}\)/);
  assert.match(src('index.js'), /'Oldest update ' \+ relativeTime\(t\)/);
});
await ok('team cost reads "Not set" only when people_set is false AND the team cost total is 0', () => {
  const e = sampleEconomics(MONTH, MONTH);
  const setButFlagOff = { ...e, people_set: false };
  const s = strip(setButFlagOff);
  assert.equal(s.teamText, null); assert.equal(s.team, e.totals.team_cost); assert.equal(s.marginText, null);
  assert.ok(marginTable(setButFlagOff).rows.some(r => r.team_cost > 0));
  const none = { ...e, people_set: false, totals: { ...e.totals, team_cost: 0 } };
  assert.equal(strip(none).teamText, 'Not set'); assert.equal(strip(none).marginText, 'Needs team cost');
});
await ok('a month is 01 to 12 only; the page shows the month the worker answered', () => {
  for (const m of ['2026-01', '2026-09', '2026-12']) assert.ok(MONTH_RE.test(m), m);
  for (const m of ['2026-00', '2026-13', '2026-99', '2026-1', 'x']) assert.ok(!MONTH_RE.test(m), m);
  assert.match(src('index.js'), /MONTH_RE\.test\(String\(got \|\| ''\)\) && got !== st\.month\) \{ st\.month = got;/);
});

await ok('the sample world lives in pages/money/sample.js only; no innerHTML; the page has no load()', () => {
  const files = fs.readdirSync(DIR);
  for (const f of files) if (f !== 'reads.js' && f !== 'sample.js') assert.ok(!/from '\.\/sample\.js'/.test(src(f)), f + ' reads the sample directly');
  assert.ok(!fs.readdirSync(path.join(ROOT, 'pages', '_sample')).some(f => /money|economics|billing/i.test(f)), 'no shared fixture');
  for (const f of files) assert.ok(!/innerHTML|insertAdjacentHTML|\bhtml:/.test(src(f)), f + ' writes HTML');
  assert.ok(!/^\s*(async\s+)?load\s*\(/m.test(noComments(src('index.js'))), 'no load()');
  for (const f of files) assert.ok(!/from '\.\.\/\.\.\/write\.js'/.test(src(f)), f + ' imports write.js (the page is read only)');
});

asRole('owner');
setReader(null);
done('money');
