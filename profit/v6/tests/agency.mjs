// node tests/agency.mjs (from profit/v6). All brands: rows worst first, the totals strip is the sum of the rows, the
// numbers are the brand's own metrics.js reads (the Home numbers). Clients and Team draw no owner-only field the answer
// did not carry. Every link on the four agency pages is a v6 address or a ../v5/ address.
import assert from 'node:assert/strict';
import { ok, done, useFixtures, NL, CK, NOW } from './_fixtures.mjs';
import { session } from '../session.js';
import { storeSales, storeMer } from '../metrics.js';
import { windowFor } from '../window.js';
import { brandRows, totalsOf, standing, sumOf } from '../pages/all-brands/model.js';
import { loadAllBrands } from '../pages/all-brands/reads.js';
import { clientsModel } from '../pages/clients/reads.js';
import { sampleClients } from '../pages/clients/sample.js';
import { teamModel } from '../pages/team/reads.js';
import { sampleTeam } from '../pages/team/sample.js';
import { approvalsModel } from '../pages/approvals/model.js';
import { sampleAnswers } from '../pages/approvals/sample.js';
import { BUILT } from '../router.js';
import { lineOf } from '../menu.js';

const TODAY = '2026-12-01';
const M = (value, goal, state = 'ok') => ({ value, state, goal: goal == null ? null : { value: goal, name: 'Goal' } });
const B = (id, name, extra = {}) => ({ id, name, slug: name.toLowerCase().replace(/[^a-z]+/g, '-'), connections: ['shopify', 'meta'], ...extra });
/* a v6 address: #/<view>/<brand>/<line>/<tab> with a line the menu knows; or a v5 address */
const validHref = href => {
  if (/^\.\.\/v5\/#\//.test(href)) return true;
  const m = /^#\/(brand|agency)\/([^/?]+)\/([^/?]+)(?:\/([^/?]+))?(\?.*)?$/.exec(href);
  return !!m && !!lineOf(m[3]);
};

await ok('All brands: worst first, and the totals strip is the sum of the rows', () => {
  const list = [
    { brand: B('b1', 'Met Brand'), today: M(100), week: M(1000), spend: M(250), mer: M(4, 2.5) },
    { brand: B('b2', 'Far Under'), today: M(50), week: M(500), spend: M(500), mer: M(1, 2.5) },
    { brand: B('b3', 'No Goal'), today: M(20), week: M(300), spend: M(100), mer: M(3, null) },
    { brand: B('b4', 'Not Connected', { connections: ['meta'] }), today: M(null, null, 'not_connected'), week: M(null, null, 'not_connected'), spend: M(80), mer: M(null, null, 'pending') },
    { brand: B('b5', 'Just Under'), today: M(70), week: M(700), spend: M(300), mer: M(2.33, 2.5) },
  ];
  const rows = brandRows(list, { waiting: { b2: 3 }, changes: { b1: 2 } });
  assert.deepEqual(rows.map(r => r.id), ['b4', 'b2', 'b5', 'b3', 'b1']);
  const t = totalsOf(rows);
  assert.equal(t.salesToday, 240); assert.equal(t.salesWeek, 2500); assert.equal(t.spend, 1230);
  assert.equal(t.salesWeek, sumOf(rows, r => r.salesWeek)); assert.equal(t.spend, sumOf(rows, r => r.spend));
  assert.equal(t.waiting, 3); assert.equal(t.changes, 2);
  assert.equal(standing({ mer: M(1, 2.5), connected: true }).id, 'under');
});
await ok('All brands: each row is the brand\'s own metrics.js numbers (the Home reads)', async () => {
  await useFixtures();
  const d = await loadAllBrands(session().brands, { now: NOW });
  const rows = brandRows(d.list, d);
  const nl = rows.find(r => r.id === NL), b = session().brands.find(x => x.id === NL);
  const week = windowFor(b, { preset: '7d' }, NOW);
  assert.equal(nl.salesWeek, (await storeSales(b, week, { compare: 'none', series: false, breakdown: false, goal: false })).value);
  assert.equal(nl.mer, (await storeMer(b, week, { compare: 'none', series: false, breakdown: false })).value);
  assert.ok(nl.salesWeek > 0 && nl.mer > 0);
  assert.equal(rows.length, session().brands.length);
  const t = totalsOf(rows);
  assert.equal(t.salesWeek, sumOf(rows, r => r.salesWeek));
  for (const r of rows) for (const href of [r.href, r.waitingHref, r.changesHref]) assert.ok(validHref(href), href);
  assert.ok(rows.find(r => r.id === CK));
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
await ok('Team: no owner block unless the answer carries one; the No owner list and who does what', () => {
  const s = sampleTeam(TODAY);
  const m = teamModel(s);
  assert.ok(!('owner' in m));
  assert.equal(m.noOwner.length, 2);
  assert.ok(m.people.every(p => p.name !== 'Not assigned'));
  assert.equal(m.counts.total, s.workload.total);
  assert.ok(m.byBrand.length > 0 && m.byBrand.some(b => b.noOwner > 0));
  assert.equal(m.byBrand.reduce((t, b) => t + b.n, 0), s.workload.people.reduce((t, p) => t + p.n, 0));
  assert.deepEqual(m.checkin.rows.map(r => r.state), ['none', 'plan', 'plan', 'out']);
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
