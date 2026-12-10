// node tests/desk.mjs (from profit/v6). Agency > Desk, the pure half (pages/desk/model.js).
import assert from 'node:assert/strict';
import * as M from '../pages/desk/model.js';

let n = 0;
const ok = (name, fn) => { fn(); n++; console.log('ok', name); };
const day = (mer, spend = 100) => ({ date: '2026-12-01', mer, sales: mer * spend, spend });
const report = {
  brands: [
    { act_id: 'brand_b', name: 'Bravo', goal_mer: 2.5, break_even: 1.8, cols: [{ mer: 2.6, sales: 260, spend: 100 }, { mer: 2.9 }], days14: [day(2.6)] },
    { act_id: 'brand_a', name: 'Alpha', goal_mer: 2.5, break_even: 1.65, cols: [{ mer: 0.5, sales: 50, spend: 100 }, { mer: 0.3 }], days14: [day(0.5)] },
    { act_id: 'brand_c', name: 'Charlie', goal_mer: 2.5, break_even: null, cols: [{ mer: 1.9, sales: 190, spend: 100 }, {}], days14: [day(1.9)] },
    { act_id: 'brand_new', name: 'Delta', goal_mer: null, break_even: null, cols: [{}, {}], days14: [] },
    { act_id: 'brand_z', name: 'Zulu', goal_mer: 2.5, break_even: 1.5, cols: [{ mer: 0, sales: 0, spend: 80 }], days14: [] },
  ],
  lucky: { act_id: 'brand_lucky_golf', name: 'Lucky Golf', website: { goal_mer: 2.5, break_even: 1.55, cols: [{ mer: 2.7, sales: 5200 }, { mer: 2.4 }], days14: [day(2.7, 1911)] }, not_connected: [{ key: 'amazon', label: 'Amazon', needs: 'x' }] },
  flags: [
    { id: '1', company: 'mobius', brand: 'Alpha', type: 'launch_late', title: '3 launches late' },
    { id: '2', company: 'lucky', brand: 'Lucky Golf', type: 'spend_stopped', title: 'Lucky Golf: 1 live campaign stopped spending' },
    { id: '3', company: 'mobius', brand: 'Alpha', type: 'under_break_even', title: 'Under break-even 30 days in a row' },
    { id: '4', company: 'mobius', brand: 'Bravo', type: 'launch_late', title: '21 launches late' },
  ],
  google: { list: 'no_access', lucky: 'error: sign-in failed' },
};

ok('tone: at goal, under goal, under break-even, no goal', () => {
  assert.equal(M.tone(2.6, 2.5, 1.8), 'good');
  assert.equal(M.tone(2.0, 2.5, 1.8), 'warn');
  assert.equal(M.tone(1.7, 2.5, 1.8), 'bad');
  assert.equal(M.tone(1.0, 2.5, null), 'warn');
  assert.equal(M.tone(1.0, null, null), 'quiet');
  assert.equal(M.tone(null, 2.5, 1), 'quiet');
});

ok('clients: the second company is a client row, by name, with its foil flag', () => {
  const rows = M.clientRows(report);
  assert.deepEqual(rows.map(r => r.name), ['Alpha', 'Bravo', 'Charlie', 'Delta', 'Lucky Golf', 'Zulu']);
  const l = rows.find(r => r.lucky);
  assert.equal(l.mer, 2.7); assert.equal(l.week, 2.4); assert.equal(l.spend, 1911); assert.equal(l.tone, 'good');
  assert.equal(l.extra.notConnected.length, 1);
  assert.equal(rows.find(r => r.name === 'Delta').empty, true);
  assert.equal(rows.find(r => r.name === 'Delta').tone, 'quiet');
  assert.equal(rows.find(r => r.name === 'Zulu').tone, 'bad', 'spend with no web sales is red');
  assert.equal(M.clientLine(rows), '2 of 5 at goal yesterday');
});

ok('flags: money first, then the biggest late count; lead names the brand once', () => {
  const f = M.flagRows(report);
  assert.deepEqual(f.map(x => x.id), ['3', '2', '4', '1']);
  assert.equal(f[0].lead, 'Alpha: Under break-even 30 days in a row');
  assert.equal(f[1].lead, 'Lucky Golf: 1 live campaign stopped spending');
  assert.equal(f[1].lucky, true);
  assert.equal(f[2].lead, 'Bravo: 21 launches late');
});

ok('team: everyone on the roster, a person with no tasks too, check-in and role words', () => {
  const workload = { people: [
    { key: 'team:a', name: 'Avery', n: 10, late: 8, overdue: [{ name: 't', late: true }], days: { '2026-12-11': [{ name: 'u', late: false }] } },
    { key: 'team:s', name: 'Sam', n: 0, late: 0, overdue: [], days: {} },
    { key: 'none', name: 'Not assigned', n: 2, late: 2 },
    { key: 'client', name: 'Assigned to the client', client: true, n: 1 },
  ] };
  const plans = { posted: true, people: [{ name: 'Avery', state: 'plan', items: ['Statics'], roles: ['designer'] }] };
  const econ = { people: [{ name: 'Sam (Google)' }] };
  const t = M.teamRows(workload, plans, econ);
  assert.deepEqual(t.map(p => p.name), ['Avery', 'Sam']);
  assert.equal(t[0].check, 'Posted a plan'); assert.deepEqual(t[0].items, ['Statics']); assert.equal(t[0].onTime, 2); assert.equal(t[0].role, 'Designer');
  assert.equal(t[1].role, 'Google'); assert.equal(t[1].check, null);
  assert.equal(M.teamSub(t[1]), 'Google · nothing on the task board');
  assert.equal(M.teamSub(t[0]), '10 open · 8 late');
});

ok('systems: up, failing, not read, Google status words', () => {
  const s = M.systemRows({ backoffice: { uptime: { last_check: { ok: 1 } }, jobs: { failing: [] }, summary: { open: 2 } }, report, plans: { posted: false }, day: { errors: [] }, appName: 'App' });
  const by = Object.fromEntries(s.map(x => [x.key, x]));
  assert.equal(by.app.tone, 'good'); assert.equal(by.jobs.tone, 'good'); assert.equal(by.errors.tone, 'warn'); assert.equal(by.errors.note, '2 open');
  assert.equal(by.gtasks.tone, 'bad'); assert.equal(by.glucky.tone, 'bad'); assert.equal(by.slack.tone, 'warn'); assert.equal(by.calendar.tone, 'good');
  const none = M.systemRows({});
  assert.ok(none.every(x => x.tone === 'quiet'), 'nothing read is grey, never green');
});

ok('day: past, now, next, later; all-day kept apart', () => {
  const ev = (id, s, e, extra = {}) => ({ id, start: `2026-12-10T${s}:00-06:00`, end: `2026-12-10T${e}:00-06:00`, all_day: false, ...extra });
  const now = Date.parse('2026-12-10T09:00:00-06:00');
  const rows = M.dayRows({ events: [{ id: 'h', all_day: true, title: 'Holiday' }, ev('a', '05:00', '06:00'), ev('b', '07:00', '10:00'), ev('c', '12:00', '13:00'), ev('d', '14:00', '15:00')] }, now);
  assert.deepEqual(rows.map(r => r.when), ['past', 'now', 'next', 'later']);
  assert.equal(M.allDay({ events: [{ all_day: true }, { all_day: false }] }).length, 1);
  assert.deepEqual(M.dayRows(null), []);
});

ok('money: the Ledger figure only when the Ledger answered', () => {
  assert.equal(M.moneyTile(null), null);
  assert.equal(M.moneyTile({ ledger: { ok: true, revenue: 4600 }, totals: { team_cost: 8908 } }).collected, 4600);
  assert.equal(M.moneyTile({ ledger: { ok: false, revenue: 0 }, totals: {} }).collected, null);
  assert.equal(M.money(null), '-'); assert.equal(M.money(19077), '$19.1K'); assert.equal(M.xx(2.568), '2.6x');
});

ok('named ads only', () => {
  assert.equal(M.namedAd({ name: '604325751802' }), false);
  assert.equal(M.namedAd({ name: 'google:(no ad)' }), false);
  assert.equal(M.namedAd({ name: '321 - 3 | Still' }), true);
});
console.log(`${n} passed`);
