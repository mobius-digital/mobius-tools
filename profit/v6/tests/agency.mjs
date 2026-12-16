// node tests/agency.mjs (from profit/v6). All brands: rows worst first; each row is the brand's own metrics.js reads
// (the Home numbers); the totals strip is metrics.js 'all' (never a sum worked out in the page). One waiting unit on
// All brands, Approvals and Clients. Clients and Team draw no owner-only field the answer did not carry. Every link on
// the four agency pages is a built v6 page or a ../v5/ fallback.
import assert from 'node:assert/strict';
import { ok, done, useFixtures, NL, CK, NOW } from './_fixtures.mjs';
import { session } from '../session.js';
import { setReader } from '../data.js';
import { storeSales, adSpend, storeMer } from '../metrics.js';
import { windowFor } from '../window.js';
import { brandRows, standing, changesHref, unread, totalsOf, otherSpend, otherSpendLine, todayUnread, todayMissing } from '../pages/all-brands/model.js';
import { loadAllBrands } from '../pages/all-brands/reads.js';
import { clientsModel } from '../pages/clients/reads.js';
import { sampleClients } from '../pages/clients/sample.js';
import { teamModel, OWN } from '../pages/team/reads.js';
import { sampleTeam } from '../pages/team/sample.js';
import { approvalsModel, waitingByBrand } from '../pages/approvals/model.js';
import { sampleAnswers } from '../pages/approvals/sample.js';
import { loadApprovals } from '../pages/approvals/reads.js';
import { BUILT } from '../router.js';
import { lineOf } from '../menu.js';

const TODAY = '2026-12-01';
const O = { compare: 'none', series: false, breakdown: false };
const M = (value, goal, state = 'ok') => ({ value, state, goal: goal == null ? null : { value: goal, name: 'Goal' } });
const B = (id, name, extra = {}) => ({ id, name, slug: name.toLowerCase().replace(/[^a-z]+/g, '-'), connections: ['shopify', 'meta'], ...extra });
/* a link that opens something: a v6 page that is BUILT on this branch (#/<view>/<brand>/<line>/<tab>), or a ../v5/
   fallback (linkFor). A line not built here (Changes, Notifications) must come through linkFor. */
const validHref = href => {
  if (/^\.\.\/v5\/#\//.test(href)) return true;
  const m = /^#\/(brand|agency)\/([^/?]+)\/([^/?]+)\/([^/?]+)(\?.*)?$/.exec(href);
  return !!m && !!lineOf(m[3]) && BUILT.has(m[3] + '/' + m[4]);
};

await ok('All brands: worst first (goal standing from metrics.goalStatus)', () => {
  const list = [
    { brand: B('b1', 'Met Brand'), today: M(100), week: M(1000), spend: M(250), mer: M(4, 2.5) },
    { brand: B('b2', 'Far Under'), today: M(50), week: M(500), spend: M(500), mer: M(1, 2.5) },
    { brand: B('b3', 'No Goal'), today: M(20), week: M(300), spend: M(100), mer: M(3, null) },
    { brand: B('b4', 'Not Connected', { connections: ['meta'] }), today: M(null, null, 'not_connected'), week: M(null, null, 'not_connected'), spend: M(80), mer: M(null, null, 'pending') },
    { brand: B('b5', 'Just Under'), today: M(70), week: M(700), spend: M(300), mer: M(2.33, 2.5) },
  ];
  const rows = brandRows(list, { waiting: { b2: 3 }, changes: { b1: 2 } });
  assert.deepEqual(rows.map(r => r.id), ['b4', 'b2', 'b5', 'b3', 'b1']);
  assert.equal(standing({ mer: M(1, 2.5), connected: true }).id, 'under');
  assert.equal(standing({ mer: M(2.5, 2.5), connected: true }).id, 'met');
  assert.equal(rows.find(r => r.id === 'b2').waiting, 3);
  assert.deepEqual(unread(rows), ['Not Connected'], 'a row with a not ok number is named');
});
await ok('All brands: rows are the Home reads; the totals row is the rows added up (audit 12-06)', async () => {
  await useFixtures();
  const d = await loadAllBrands(session().brands, { now: NOW });
  const rows = brandRows(d.list, d);
  const nl = rows.find(r => r.id === NL), b = session().brands.find(x => x.id === NL);
  const week = windowFor(b, { preset: '7d' }, NOW);
  assert.equal(nl.metrics.week.value, (await storeSales(b, week, { ...O, goal: false })).value);
  assert.equal(nl.mer, (await storeMer(b, week, O)).value);
  assert.ok(nl.metrics.week.value > 0 && nl.mer > 0);
  assert.equal(rows.length, session().brands.length);
  /* the totals equal the rows: never a second agency read that disagrees with them (VF $23,763 row, $83,423 total vs
     $107,133 of rows) */
  const add = k => Math.round(rows.reduce((t, r) => t + (r.metrics[k] && r.metrics[k].state !== 'error' && r.metrics[k].state !== 'not_connected' && r.metrics[k].value != null ? +r.metrics[k].value : 0), 0) * 100) / 100;
  assert.equal(d.totals.week.value, add('week'));
  assert.equal(d.totals.spend.value, add('spend'));
  assert.ok(d.totals.mer.value > 0);
  for (const r of rows) for (const href of [r.href, r.waitingHref, r.changesHref]) assert.ok(validHref(href), href);
  assert.ok(!/\?/.test(changesHref()), 'no ?brand= on the agency Changes link');
});
await ok('All brands: totals add up, MER over brands with both, Amazon named, today not read, store connected by the read', async () => {
  const list = [
    { brand: B('a', 'A'), today: M(100), week: M(1000), spend: M(400), mer: M(2.5, 2.5) },
    { brand: B('vf', 'Vet Formula'), today: M(50), week: M(1000), spend: { ...M(23763), breakdown: { rows: [{ id: 'meta', value: 338 }, { id: 'google', value: 100 }, { id: 'amazon', value: 20337 }, { id: 'pinterest', label: 'Pinterest', value: 684.83 }] } }, mer: M(0.04, null) },
    { brand: B('y', 'Yak', { connections: ['meta', 'triple_whale'] }), today: M(0), week: M(6084), spend: M(2000), mer: M(3, 2.5), probe: { hours: [], spend: 151 } },
    { brand: B('s', 'Small Co', { tz: 'America/Chicago' }), today: M(0), week: M(900), spend: M(70), mer: M(2, 2.5), probe: { hours: [{ hour: 0, sales: 0 }, { hour: 1, sales: 0 }, { hour: 2, sales: 0 }], spend: 0 } },
    { brand: B('vp', 'VetriPaws', { connections: ['meta', 'klaviyo'] }), today: M(38.94), week: M(774.81), spend: M(1103.98), mer: M(0.7, null) },
    { brand: B('n', 'No Store'), today: M(null, null, 'not_connected'), week: M(null, null, 'not_connected'), spend: M(80), mer: M(null, null, 'pending') },
  ];
  const rows = brandRows(list);
  const T = totalsOf(rows);
  assert.equal(T.spend.value, 400 + 23763 + 2000 + 70 + 1103.98 + 80, 'total spend = the rows');
  assert.equal(T.week.value, 1000 + 1000 + 6084 + 900 + 774.81);
  assert.equal(T.mer.value, Math.round(((1000 + 1000 + 6084 + 900 + 774.81) / (400 + 23763 + 2000 + 70 + 1103.98)) * 100) / 100, 'MER only over brands with both');
  assert.deepEqual(T.left, ['No Store']);
  /* every spend that is not Meta or Google is named, biggest first; Meta and Google never are */
  assert.deepEqual(otherSpend(rows.find(r => r.id === 'vf').metrics.spend).map(x => x.name), ['Amazon ads', 'Pinterest']);
  assert.equal(otherSpendLine(rows.find(r => r.id === 'vf').metrics.spend, v => '$' + Math.round(v)), 'incl. Amazon ads $20337, Pinterest $685');
  assert.equal(otherSpendLine(rows.find(r => r.id === 'a').metrics.spend, String), null);
  /* "No sales read yet" only on a stalled read (PR #541's rule), never on any true $0 day */
  assert.equal(todayUnread(rows.find(r => r.id === 'y')), true, 'Yak: $0 while ads spent $151 = not read yet');
  assert.equal(todayUnread(rows.find(r => r.id === 's'), new Date('2026-12-06T09:30:00Z')), false, 'a small brand at 3am, hours up to now, no spend: a real $0');
  assert.equal(todayUnread(rows.find(r => r.id === 's'), new Date('2026-12-06T20:30:00Z')), true, 'same hours at 2pm: stalled');
  assert.equal(todayUnread(rows.find(r => r.id === 'a')), false);
  assert.equal(todayMissing({ sales: 0, hours: [{ hour: 0, sales: 0 }, { hour: 1, sales: 0 }], spend: 0, nowHour: 2 }), false);
  assert.equal(todayMissing({ sales: 0, hours: [] }), true);
  assert.equal(todayMissing({ sales: 870, hours: [] }), false);
  assert.equal(todayMissing, (await import('../pages/home/homedata.js')).todayStoreMissing, 'All brands uses the home helper from PR #541, not a copy');
  const fs = await import('node:fs');
  for (const f of ['index.js', 'index7.js']) assert.match(fs.readFileSync(new URL('../pages/all-brands/' + f, import.meta.url), 'utf8'), /otherSpendLine\(r\.metrics\.spend/, f + ' names the other spend on the row');
  /* a Shopify store with no Triple Whale and no shopify row in connections is connected (VetriPaws) */
  assert.equal(rows.find(r => r.id === 'vp').connected, true);
  assert.equal(rows.find(r => r.id === 'n').connected, false);
});
await ok('a store with Shopify through the app and no Triple Whale reads its sales (VetriPaws, audit 12-06)', async () => {
  const win = { from: '2026-11-30', to: '2026-12-06', days: 7, preset: 'custom', partial: false };
  const rows = ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06'].map(date => ({ date, sales: 100, orders: 2 }));
  const client = store => ({ account: { act_id: 'brand_vp' }, rows, totals: { sales: 700, orders: 14 }, store_source: store });
  const vp = { id: 'brand_vp', slug: 'vp', name: 'VP', connections: ['meta', 'klaviyo'] };
  setReader(async path => (/\/api\/client\?/.test(path) ? client('shopify') : {}));
  const s = await storeSales(vp, win, { ...O, goal: false });
  assert.equal(s.state, 'ok'); assert.equal(s.value, 700);
  setReader(async path => (/\/api\/client\?/.test(path) ? client('triple_whale') : {}));
  assert.equal((await storeSales({ ...vp, id: 'brand_vp2' }, win, { ...O, goal: false })).state, 'not_connected', 'no store source of its own: not connected');
  setReader(null);
});
await ok('one waiting unit: All brands, Approvals and Clients show the same number per brand', async () => {
  await useFixtures();
  const d = await loadAllBrands(session().brands, { now: NOW });
  const brands = session().brands;
  const ans = await loadApprovals();
  const m = approvalsModel(ans, { brands });
  for (const b of brands) {
    const shown = approvalsModel(ans, { brands, brand: b.slug }).count;
    assert.equal(d.waiting[b.id] || 0, shown, b.name + ': All brands = Approvals filter');
  }
  assert.equal(d.waitingTotal, m.total, 'the agency total is every Approvals row once');
  const c = clientsModel({ brands, clients: sampleClients(TODAY).clients, requests: { items: [] }, onboard: { clients: [] }, waiting: waitingByBrand(m) }, { brands, today: TODAY });
  for (const r of c.rows) assert.equal(r.waiting, d.waiting[r.id] || 0, r.name + ': Clients = All brands');
  assert.equal(m.total, m.count);
});
await ok('Clients: no money column unless the answer carries one; asks and logins per brand', () => {
  const s = sampleClients(TODAY);
  const brands = [B(NL, 'Northlake Golf'), B('brand_summit_sticks', 'Summit Sticks'), B('brand_fairway_supply', 'Fairway Supply', { status: 'paused' })];
  const m = clientsModel({ brands, clients: s.clients, requests: s.requests, onboard: s.onboard, waiting: { [NL]: 4 } }, { brands, today: TODAY });
  assert.equal(m.money, false);
  assert.ok(m.rows.every(r => !('retainer' in r)));
  assert.equal(m.rows.length, 2, 'a paused brand is not listed');
  const nl = m.rows.find(r => r.id === NL);
  assert.equal(nl.people.length, 2); assert.equal(nl.us, 1); assert.equal(nl.waiting, 4);
  assert.ok(validHref(nl.waitingHref) && validHref(nl.homeHref));
  const owner = clientsModel({ brands: brands.map(b => ({ ...b, retainer: 3000 })), clients: s.clients, requests: s.requests, onboard: s.onboard }, { brands, today: TODAY });
  assert.equal(owner.money, true);
  assert.equal(owner.rows[0].retainer, 3000);
  assert.ok(m.requests.every(r => r.waitsOn === 'us' || r.waitsOn === 'client'));
  assert.equal(m.requests[0].waitsOn, 'us');
});
await ok('Clients: demo and paused brands out, the owner\'s own login out, looked this week counts clients (audit 12-06)', () => {
  const brands = [B('brand_lucky', 'Lucky Golf'), B('brand_vp', 'VetriPaws'), B('brand_si', 'SpeedIn'), B('brand_demo', 'Harborline Supply', { status: 'demo' }), B('brand_p', 'Paused Co', { status: 'paused' })];
  const clients = { clients: [
    { email: 'sam@example.com', name: 'Sam Owner', brands: [{ id: 'brand_lucky' }], last_seen: '2026-12-05' },
    { email: 'dan@example.com', name: 'Dan', brands: [{ id: 'brand_lucky' }], last_seen: '2026-10-23' },
    { email: 'p@example.com', name: 'Pranitha', brands: [{ id: 'brand_vp' }, { id: 'brand_si' }], last_seen: '2026-12-03' },
  ] };
  const m = clientsModel({ brands, clients, requests: { items: [] }, onboard: { clients: [] } }, { brands, today: '2026-12-06', me: { email: 'sam@example.com', name: 'Sam Owner' } });
  /* only the exact email hides a login: same first name or same part before the @ is someone else */
  const other = clientsModel({ brands, clients, requests: { items: [] }, onboard: { clients: [] } }, { brands, today: '2026-12-06', me: { email: 'SAM@example.com', name: 'Dan' } });
  assert.equal(other.counts.logins, 2);
  const nameOnly = clientsModel({ brands, clients, requests: { items: [] }, onboard: { clients: [] } }, { brands, today: '2026-12-06', me: { email: 'dan.other@example.com', name: 'Dan' } });
  assert.equal(nameOnly.counts.logins, 3, 'a first name match is not the same person');
  assert.deepEqual(m.rows.map(r => r.name).sort(), ['Lucky Golf', 'SpeedIn', 'VetriPaws']);
  assert.equal(m.counts.paused, 2, 'demo and paused are counted as not listed');
  assert.equal(m.counts.logins, 2, 'the owner\'s own login is not a client login');
  assert.deepEqual(m.rows.find(r => r.name === 'Lucky Golf').people.map(p => p.name), ['Dan']);
  assert.equal(m.counts.recent, 2, 'two clients (VetriPaws, SpeedIn) looked this week, by row');
});
await ok('Team: no owner block unless the answer carries one; the No owner list and who does what', () => {
  const s = sampleTeam(TODAY);
  const m = teamModel(s);
  assert.ok(!('owner' in m));
  assert.equal(m.noOwner.length, 3, 'two dated, one with no date');
  assert.ok(m.people.every(p => p.name !== 'Not assigned'));
  assert.equal(m.counts.total, s.workload.total);
  assert.ok(m.byBrand.length > 0 && m.byBrand.some(b => b.noOwner > 0));
  assert.equal(m.byBrand.reduce((t, b) => t + b.n, 0), s.workload.people.reduce((t, p) => t + p.n, 0));
  assert.deepEqual(m.checkin.rows.map(r => r.state), ['plan', 'plan', 'plan', 'none', 'out'], 'plans first, then not yet, then out');
  assert.equal(m.words.source, OWN);
  assert.deepEqual(teamModel({ workload: { ...s.workload, owner_only: { margin: 1 } }, plans: null }).owner, { margin: 1 });
  assert.equal(teamModel({ workload: s.workload, plans: null }).checkin, null);
});
await ok('every link on Approvals is a v6 or ../v5/ address', () => {
  const brands = session().brands;
  const m = approvalsModel({ ...sampleAnswers(TODAY), calls: { rows: [{ act_id: NL, platform: 'meta', kind: 'cut' }] } }, { brands, today: TODAY });
  const hrefs = m.rows.map(r => r.btn.href);
  assert.ok(hrefs.length >= 5);
  for (const h of hrefs) assert.ok(validHref(h), h);
});
await ok('the four agency pages are built and open in the agency view', () => {
  for (const k of ['all-brands/index', 'approvals/index', 'clients/index', 'team/index']) {
    assert.ok(BUILT.has(k), k);
    const l = lineOf(k.split('/')[0]);
    assert.equal(l.view, 'agency'); assert.equal(l.who, 'team');
  }
});

done('agency');
