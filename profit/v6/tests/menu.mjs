// node tests/menu.mjs (from profit/v6). The menu by area: the same brand menu for every role, agency extras for
// the team, Sale day only on a peak day, Ads tabs per connected platform, the ad account list.
import assert from 'node:assert/strict';
import { useFixtures, ok, done, NL, CK, NOW } from './_fixtures.mjs';
import { menuFor, lineOf, canOpen, checkPeak, peakOn, setPeak, accountsFor, HIDDEN_IDS, areasFor, agencyRail, rememberBrand, rememberedBrand, rememberAgency, rememberedAgency, PHONE_AGENCY_TABS } from '../menu.js';
import { session, setSession } from '../session.js';
import { readFileSync } from 'node:fs';
import { TOP } from '../menu.js';

await useFixtures();
const nl = () => session().brands.find(b => b.id === NL);
const ck = () => session().brands.find(b => b.id === CK);
const ids = (view, role, o) => menuFor(view, role, o).map(g => ({ group: g.group, lines: g.lines.map(l => l.id) }));
const AREAS = ['home', 'ads', 'creative', 'store', 'email', 'customers', 'plan', 'reports', 'changes'];

await ok('the brand menu is the areas, in order', () => {
  const m = ids('brand', 'owner', { brand: ck() });
  assert.deepEqual(m[0], { group: null, lines: AREAS });
});
await ok('a client gets the same brand menu, and no agency group', () => {
  const m = ids('brand', 'client', { brand: ck() });
  assert.deepEqual(m, [{ group: null, lines: [...AREAS, 'requests'] }], 'the brand menu plus Requests (Dec 7 2026)');
});
await ok('the team and owner add the agency group; Money is the owner only', () => {
  const team = ids('brand', 'team', { brand: ck() }).find(g => g.group === 'Agency');
  assert.deepEqual(team.lines, ['all-brands', 'meetings', 'team', 'clients', 'approvals', 'notes', 'tracking']);
  const owner = ids('brand', 'owner', { brand: ck() }).find(g => g.group === 'Agency');
  assert.deepEqual(owner.lines, ['all-brands', 'meetings', 'team', 'money', 'clients', 'approvals', 'notes', 'tracking']);
  assert.ok(menuFor('brand', 'owner').flatMap(g => g.lines).filter(l => l.view === 'agency').length === 8);
});
await ok('the agency view lists the agency lines; a client never gets it', () => {
  assert.deepEqual(ids('agency', 'team')[0].lines, ['all-brands', 'meetings', 'team', 'clients', 'approvals', 'notes', 'tracking']);
  assert.deepEqual(ids('agency', 'client')[0].lines, [...AREAS, 'requests']);
});
await ok('the preview pages are the owner only', () => {
  assert.ok(ids('brand', 'owner').some(g => g.group === 'Preview'));
  assert.ok(!ids('brand', 'team').some(g => g.group === 'Preview'));
});
await ok('area tabs', () => {
  const tabs = id => lineOf(id).tabs.map(t => t.label);
  assert.deepEqual(tabs('creative'), ['What works', 'Production', 'Library']);
  assert.deepEqual(tabs('store'), ['Sales', 'Products', 'Website']);
  assert.deepEqual(tabs('customers'), ['Value', 'Channel overlap']);
  assert.deepEqual(tabs('plan'), ['Pace', 'Profit', 'Calendar']);
  assert.deepEqual(tabs('reports'), ['Daily', 'Weekly', 'Monthly', 'Sale recaps', 'Documents']);
});
await ok('Email and SMS: a brand line right after Store, three tabs, everyone opens it', () => {
  const l = lineOf('email');
  assert.equal(l.label, 'Email and SMS');
  assert.deepEqual(l.tabs.map(t => [t.id, t.label]), [['overview', 'Overview'], ['campaigns', 'Campaigns'], ['flows', 'Flows']]);
  for (const role of ['owner', 'team', 'client']) {
    const lines = ids('brand', role, { brand: nl() })[0].lines;
    assert.equal(lines[lines.indexOf('store') + 1], 'email', role);
    assert.ok(canOpen(l, role), role);
  }
  const src = readFileSync(new URL('../router.js', import.meta.url), 'utf8');
  for (const tab of ['overview', 'campaigns', 'flows']) assert.match(src, new RegExp(`'email/${tab}'`));
});
await ok('Ads: a tab per platform with its logo; a brand shows the ones it has connected', () => {
  assert.deepEqual(lineOf('ads').tabs.map(t => t.id), ['meta', 'google', 'tiktok', 'amazon']);
  assert.ok(lineOf('ads').tabs.every(t => t.logo === t.id));
  assert.deepEqual(lineOf('ads', nl()).tabs.map(t => t.id), ['meta', 'google']);
  const ads = menuFor('brand', 'client', { brand: nl() })[0].lines.find(l => l.id === 'ads');
  assert.deepEqual(ads.tabs.map(t => t.id), ['meta', 'google']);
});
await ok('ad accounts: the picker list per platform', () => {
  assert.equal(accountsFor(nl(), 'meta').length, 2);
  assert.equal(accountsFor(nl(), 'google').length, 1);
  assert.deepEqual(accountsFor(ck(), 'meta'), []);
});
await ok('Sale day pins on top only on a peak day', async () => {
  assert.equal(await checkPeak(nl(), NOW), true);           // Northlake's sale runs Nov 26 to 30 (5 days): a peak
  assert.equal(peakOn(nl(), NOW), true);
  assert.equal(ids('brand', 'client', { brand: nl(), now: NOW })[0].lines[0], 'sale-day');
  assert.equal(peakOn(nl(), NOW + 3 * 864e5), false, 'the next day needs a fresh read');
  setPeak(NL, false, '2026-11-28');
  assert.equal(ids('brand', 'owner', { brand: nl(), now: NOW })[0].lines[0], 'home');
});
await ok('a long event is not a peak', async () => {
  await useFixtures({ 'season-war': j => ({ ...j, sale: { start: '2026-11-01', end: '2026-11-30', set: 1 } }) });
  await checkPeak(nl(), NOW);
  assert.equal(peakOn(nl(), NOW), false);
  await useFixtures();
});
await ok('lines that open by address: My day, the bell, Profile, Settings, Sale day', () => {
  for (const id of ['my-day', 'notifications', 'profile', 'settings', 'sale-day', 'changes']) { assert.ok(HIDDEN_IDS.includes(id), id); assert.ok(canOpen(lineOf(id), 'client'), id); }
  assert.ok(!canOpen(lineOf('money'), 'team'));
  assert.ok(!canOpen(lineOf('approvals'), 'client'));
  assert.ok(!canOpen(lineOf('notes'), 'client'), 'Agency > Notes is the team inbox, never a client');
});
await ok('the engine word never shows on screen', () => {
  const all = ['owner', 'team', 'client'].flatMap(r => ['brand', 'agency'].flatMap(v => menuFor(v, r, { brand: nl() })))
    /* the Meetings line's Client call tab is a meeting with a client, not the engine's word: the one exception */
    .flatMap(g => [g.group || '', ...g.lines.flatMap(l => [l.label, l.text, ...l.tabs.filter(t => !(l.id === 'meetings' && t.id === 'client')).map(t => t.label)])]);
  for (const id of ['sale-day', ...HIDDEN_IDS]) { const l = lineOf(id); all.push(l.label, l.text); }
  assert.deepEqual(all.filter(t => /\bcalls?\b/i.test(t)), []);
});

await ok('#/gallery is a top route for the owner and its page is in the router BUILT list', () => {
  assert.ok(TOP.includes('gallery'));
  const l = lineOf('gallery');
  assert.ok(l && canOpen(l, 'owner') && !canOpen(l, 'team') && !canOpen(l, 'client'));
  assert.ok(ids('brand', 'owner').find(g => g.group === 'Preview').lines.includes('gallery'));
  const src = readFileSync(new URL('../router.js', import.meta.url), 'utf8');
  assert.match(src, /'gallery\/index'/);
});

await ok('Meetings: an agency line for the team and owner, Team meeting and Client call, both pages built', () => {
  const l = lineOf('meetings');
  assert.ok(l && l.view === 'agency' && canOpen(l, 'team') && canOpen(l, 'owner') && !canOpen(l, 'client'));
  assert.deepEqual(l.tabs.map(t => [t.id, t.label]), [['team', 'Team meeting'], ['client', 'Client call'], ['past', 'Past meetings']]);
  assert.ok(!ids('brand', 'client').flatMap(g => g.lines).includes('meetings'));
  const src = readFileSync(new URL('../router.js', import.meta.url), 'utf8');
  assert.match(src, /'meetings\/team'/); assert.match(src, /'meetings\/client'/); assert.match(src, /BUILT\.add\('meetings\/past'\)/);
});

await ok('Creators: after Creative for the team and owner only when creatorProgram is exactly true, never a client', async () => {
  const { setFeatures } = await import('../menu.js');
  setFeatures({});
  assert.ok(!ids('brand', 'owner', { brand: ck() })[0].lines.includes('creators'));
  assert.ok(!canOpen(lineOf('creators'), 'owner'), 'refused by address when off');
  setFeatures({ creatorProgram: true });
  assert.deepEqual(ids('brand', 'team', { brand: ck() })[0].lines, ['home', 'ads', 'creative', 'creators', 'store', 'email', 'customers', 'plan', 'reports', 'changes']);
  assert.ok(!ids('brand', 'client', { brand: ck() })[0].lines.includes('creators'));
  assert.ok(canOpen(lineOf('creators'), 'team') && !canOpen(lineOf('creators'), 'client'));
  setFeatures({});
});

await ok('Customers never drops out: the rail areas keep every brand line in the agency view too, for every role', () => {
  /* the real /api/brands shape: connection objects, and brands with no store or no ads at all */
  const conn = (kind, id) => ({ id: kind + ':' + id, kind, external_id: id, status: 'connected' });
  const real = [
    { id: 'brand_a', slug: 'brand_a', name: 'A', connections: [conn('meta', '1'), conn('google_ads', '2'), conn('triple_whale', 'a.myshopify.com'), conn('klaviyo', 'k')] },
    { id: 'brand_b', slug: 'brand_b', name: 'B', connections: [conn('ga4', '9')] },
  ];
  const before = session();
  try {
    setSession({ brands: real });
    const brands = session().brands;
    for (const role of ['owner', 'team', 'client']) for (const view of ['brand', 'agency']) for (const b of [...brands, null]) {
      const a = areasFor(view, role, { brand: view === 'brand' ? b : null, brands, last: b && b.slug });
      const want = menuFor('brand', role, { brand: b || brands[0] }).find(g => !g.group).lines.map(l => l.id);
      assert.deepEqual(a.lines.map(l => l.id), want, `${role} ${view} ${b && b.id}`);
      assert.ok(want.includes('customers'), `${role} ${view} ${b && b.id}: Customers`);
      assert.ok(a.brand, 'the areas always open a brand');
    }
    /* the agency view opens the brand opened last, else the first */
    assert.equal(areasFor('agency', 'owner', { brands, last: 'brand_b' }).brand.id, 'brand_b');
    assert.equal(areasFor('agency', 'owner', { brands, last: 'gone' }).brand.id, 'brand_a');
  } finally { setSession({ brands: before.brands }); }
  /* the shell takes the brand lines from areasFor: the brand rail and phone bar, and in the agency view the way back to the brand */
  const shell = readFileSync(new URL('../shell.js', import.meta.url), 'utf8');
  assert.match(shell, /areasFor\(/);
});

await ok('Agency in the rail: a plain link to All brands in a brand view, every agency line in the agency view, never a popover', () => {
  for (const role of ['owner', 'team']) {
    const link = agencyRail('brand', role, { brand: ck() });
    assert.deepEqual(link, { mode: 'link', href: '#/agency/all/all-brands', label: 'Agency' }, role);
    const lines = agencyRail('agency', role);
    assert.equal(lines.mode, 'lines');
    assert.deepEqual(lines.lines.map(l => l.id), ids('agency', role).find(g => g.group === 'Agency').lines, role);
  }
  assert.equal(agencyRail('brand', 'client', { brand: ck() }), null);
  assert.equal(agencyRail('agency', 'client'), null);
  /* the shell draws it from agencyRail: no popover is opened from the rail's Agency entry */
  const shell = readFileSync(new URL('../shell.js', import.meta.url), 'utf8');
  assert.match(shell, /agencyRail\(/);
  assert.doesNotMatch(shell, /popover\([^)]*label: 'Agency'/);
  assert.doesNotMatch(shell, /function agencyButton/);
});
await ok('Agency goes back to the agency page you left, with its address; a line you cannot open, or no page, falls back', () => {
  const store = new Map(); const st = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  const lines = ids('agency', 'owner').find(g => g.group === 'Agency').lines;
  const pick = lines[lines.length - 1];
  rememberAgency('#/brand/x/home', st);
  assert.equal(rememberedAgency(st), null, 'a brand address is never kept');
  rememberAgency('#/agency/all/' + pick + '?act=brand_a&half=pm', st);
  assert.equal(agencyRail('brand', 'owner', { brand: ck(), last: rememberedAgency(st) }).href, '#/agency/all/' + pick + '?act=brand_a&half=pm');
  assert.equal(agencyRail('brand', 'owner', { brand: ck(), last: '#/agency/all/not-a-line' }).href, '#/agency/all/' + lines[0]);
  const router = readFileSync(new URL('../router.js', import.meta.url), 'utf8');
  assert.match(router, /rememberAgency\(old\)/, 'kept as you leave, from the hashchange oldURL');
});

await ok('the last brand survives a reload on an agency page (its own key, never the last route)', () => {
  const mem = new Map(), store = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)) };
  rememberBrand({ view: 'brand', brand: 'summit-sticks', line: 'home', tab: 'index' }, store);
  rememberBrand({ view: 'agency', brand: 'all', line: 'team', tab: 'index' }, store);
  rememberBrand({ view: 'brand', brand: 'all', line: 'home', tab: 'index' }, store);
  rememberBrand({ top: 'design', view: 'brand', brand: null }, store);
  assert.equal(rememberedBrand(store), 'summit-sticks');
  const brands = [{ id: 'a', slug: 'northlake-golf', name: 'Northlake Golf' }, { id: 'b', slug: 'summit-sticks', name: 'Summit Sticks' }];
  assert.equal(areasFor('agency', 'owner', { brands, last: rememberedBrand(store) }).brand.slug, 'summit-sticks', 'after a reload the agency view still opens it');
  const router = readFileSync(new URL('../router.js', import.meta.url), 'utf8');
  assert.match(router, /rememberBrand\(route\)/);
  const shell = readFileSync(new URL('../shell.js', import.meta.url), 'utf8');
  assert.match(shell, /rememberedBrand\(\)/);
  assert.doesNotMatch(shell, /getItem\(LS6\.last\)/, 'the shell never reads the brand out of the last route');
});
await ok('the phone in the agency view: All brands, Approvals, Meetings, Team and More, with a named way back to the brand', () => {
  const ag = ids('agency', 'team').find(g => g.group === 'Agency').lines;
  assert.ok(PHONE_AGENCY_TABS.every(id => ag.includes(id)), 'every tab is an agency line a teammate has');
  const shell = readFileSync(new URL('../shell.js', import.meta.url), 'utf8');
  assert.match(shell, /agencyView \? PHONE_AGENCY_TABS : PHONE_TABS/);
  assert.match(shell, /'Back to ' \+ b\.name/);
});

done('menu');
