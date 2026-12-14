// node tests/menu-v2.mjs (from profit/v6). Menu v2 (Cole, Dec 9 2026): in the new look the brand menu is two labeled
// groups, Numbers (Home, Ads, Creative, Creators, Email / SMS, Store, Customers, Plan, Reports) and Work (Tasks,
// Production, Calendar, Files, Changes), then Agency; every number area with tabs opens on an Overview; old addresses
// move to the new lines (and back in the old look); a client opens the Work lines with the same exposure as before;
// the old look keeps its one ungrouped menu. Also the pure parts of the rail, the breadcrumb and the Overview page.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { useFixtures, ok, done, NL, CK } from './_fixtures.mjs';

await useFixtures();
const M = await import('../menu.js');
const { normalise, BUILT, pageKey } = await import('../router.js');
const { session, setSession } = await import('../session.js');
const look = on => { globalThis.location = { search: on ? '?v7=1' : '', hash: '#/', pathname: '/', href: 'http://x/' + (on ? '?v7=1' : '') }; };
const unlook = () => { delete globalThis.location; };
const v7 = fn => { look(true); try { return fn(); } finally { unlook(); } };
const ck = () => session().brands.find(b => b.id === CK);
const nl = () => session().brands.find(b => b.id === NL);
const ids = (view, role, o) => M.menuFor(view, role, o).map(g => ({ group: g.group, lines: g.lines.map(l => l.id) }));
const asRole = (role, fn) => { const was = session(); setSession({ me: { ...was.me, role } }); try { return fn(); } finally { setSession({ me: was.me }); } };

const NUMBERS = ['home', 'ads', 'creative', 'email', 'store', 'customers', 'plan', 'reports'];
const WORK = ['tasks', 'board', 'calendar', 'files', 'changes'];

await ok('new look: Numbers then Work then Agency, in Cole\'s order', () => v7(() => {
  const m = ids('brand', 'owner', { brand: ck() });
  assert.deepEqual(m.map(g => g.group), ['Numbers', 'Work', 'Agency', 'Preview']);
  assert.deepEqual(m[0].lines, NUMBERS);
  assert.deepEqual(m[1].lines, WORK);
  const labels = M.menuFor('brand', 'owner', { brand: ck() }).slice(0, 2).map(g => g.lines.map(l => l.label));
  assert.deepEqual(labels, [['Home', 'Ads', 'Creative', 'Email / SMS', 'Store', 'Customers', 'Plan', 'Reports'], ['Tasks', 'Production', 'Calendar', 'Files', 'Changes']]);
}));
await ok('Creators sits after Creative when the program is on; a client never gets it', () => v7(() => {
  M.setFeatures({ creatorProgram: true });
  try {
    assert.deepEqual(ids('brand', 'team', { brand: ck() })[0].lines, ['home', 'ads', 'creative', 'creators', 'email', 'store', 'customers', 'plan', 'reports']);
    assert.ok(!ids('brand', 'client', { brand: ck() }).flatMap(g => g.lines).includes('creators'));
  } finally { M.setFeatures({}); }
}));
await ok('a client: the same Numbers and Work, Requests at the end of Work, no Agency', () => v7(() => {
  const m = ids('brand', 'client', { brand: ck() });
  assert.deepEqual(m, [{ group: 'Numbers', lines: NUMBERS }, { group: 'Work', lines: [...WORK, 'requests'] }]);
  for (const id of ['tasks', 'board', 'calendar', 'files']) { assert.ok(M.CLIENT_LINES.includes(id), id); assert.ok(M.canOpen(M.lineOf(id), 'client'), id); }
  /* Agency lines stay the team's */
  for (const id of ['all-brands', 'production', 'meetings', 'creators']) assert.ok(!M.canOpen(M.lineOf(id), 'client'), id);
}));
await ok('Agency is unchanged: its own group for the team and owner, the agency view lists only it', () => v7(() => {
  assert.deepEqual(ids('brand', 'team', { brand: ck() }).find(g => g.group === 'Agency').lines, ['all-brands', 'meetings', 'production', 'team', 'clients', 'approvals', 'automations', 'notes', 'tracking']);
  assert.deepEqual(ids('agency', 'team').map(g => g.group), ['Agency']);
}));
await ok('the old look keeps its one ungrouped menu, untouched', () => {
  unlook();
  assert.deepEqual(ids('brand', 'owner', { brand: ck() })[0], { group: null, lines: ['home', 'ads', 'creative', 'store', 'email', 'customers', 'plan', 'reports', 'changes'] });
  assert.deepEqual(M.lineOf('creative').tabs.map(t => t.id), ['what-works', 'production', 'library']);
  assert.deepEqual(M.lineOf('plan').tabs.map(t => t.id), ['pace', 'profit', 'calendar']);
});
await ok('every number area with tabs opens on Overview', () => v7(() => {
  M.setFeatures({ creatorProgram: true });
  try {
    for (const l of M.menuFor('brand', 'owner', { brand: nl() })[0].lines) {
      if (l.tabs.length < 2) continue;
      assert.equal(l.tabs[0].label, 'Overview', l.id);
    }
    const first = id => M.lineOf(id, nl()).tabs[0].id;
    /* the area's own summary page where it has one; the light Overview page where it has none */
    assert.equal(first('ads'), 'channels'); assert.equal(first('store'), 'sales'); assert.equal(first('customers'), 'value');
    assert.equal(first('plan'), 'pace'); assert.equal(first('email'), 'overview');
    assert.equal(pageKey(M.lineOf('reports'), M.lineOf('reports').tabs[0]), 'overview/index');
    assert.equal(pageKey(M.lineOf('creators'), M.lineOf('creators').tabs[0]), 'overview/index');
    assert.ok(BUILT.has('overview/index'));
    /* Production and Library left Creative; Calendar left Plan */
    /* the tab cuts (Dec 10 2026): Themes and Wearing out live inside All ads */
    assert.deepEqual(M.lineOf('creative').tabs.map(t => t.id), ['overview', 'what-works', 'best', 'tests']);
    assert.deepEqual(M.lineOf('plan').tabs.map(t => t.id), ['pace', 'profit', 'breakeven']);
    assert.match(M.lineOf('creative').text, /every platform/);
  } finally { M.setFeatures({}); }
}));
await ok('the Work lines open pages that already exist', () => v7(() => {
  const want = { tasks: 'my-day/index', board: 'creative/production', calendar: 'plan/calendar', files: 'creative/library' };
  for (const [id, key] of Object.entries(want)) { const l = M.lineOf(id); assert.equal(pageKey(l, l.tabs[0]), key, id); assert.ok(BUILT.has(key), key); }
  assert.equal(pageKey({ id: 'store' }, { id: 'sales' }), 'store/sales', 'a tab with no page of its own is pages/<line>/<tab>');
}));
await ok('old addresses move: Creative > Production, Library, My day and Plan > Calendar', () => {
  assert.deepEqual(M.movedRoute('creative', 'production', true), { line: 'board', tab: 'index' });
  assert.deepEqual(M.movedRoute('creative', 'library', true), { line: 'files', tab: 'index' });
  assert.deepEqual(M.movedRoute('my-day', 'index', true), { line: 'tasks', tab: 'index' });
  assert.deepEqual(M.movedRoute('plan', 'calendar', true), { line: 'calendar', tab: 'index' });
  assert.equal(M.movedRoute('creative', 'what-works', true), null);
  assert.equal(M.movedRoute('plan', 'pace', true), null);
  /* and back in the old look */
  assert.deepEqual(M.movedRoute('board', 'index', false), { line: 'creative', tab: 'production' });
  assert.deepEqual(M.movedRoute('files', 'index', false), { line: 'creative', tab: 'library' });
  assert.deepEqual(M.movedRoute('tasks', 'index', false), { line: 'my-day', tab: 'index' });
  assert.deepEqual(M.movedRoute('calendar', 'index', false), { line: 'plan', tab: 'calendar' });
});
await ok('the router sends an old address to the new line, in both views, for the team and a client', () => {
  const r = (line, tab, view = 'brand', brand = 'northlake-golf') => { const x = normalise({ view, brand, line, tab }); return [x.view, x.line, x.tab].join('/'); };
  v7(() => {
    assert.equal(r('creative', 'production'), 'brand/board/index');
    assert.equal(r('creative', 'library'), 'brand/files/index');
    assert.equal(r('my-day', 'index'), 'brand/tasks/index');
    assert.equal(r('plan', 'calendar'), 'brand/calendar/index');
    assert.equal(r('my-day', 'index', 'agency', 'all'), 'agency/tasks/index', 'the bell opens My day in the agency view');
    assert.equal(r('production', 'index', 'agency', 'all'), 'agency/production/index', 'Agency > Production is unchanged');
    assert.equal(r('ads', 'channels'), 'brand/ads/channels');
    asRole('client', () => {
      assert.equal(r('creative', 'production'), 'brand/board/index');
      assert.equal(r('files', 'index'), 'brand/files/index');
      assert.equal(r('production', 'index', 'agency', 'all'), 'brand/home/index', 'never the team board');
    });
  });
  unlook();
  assert.equal(r('board', 'index'), 'brand/creative/production');
  assert.equal(r('tasks', 'index'), 'brand/my-day/index');
  assert.equal(r('creative', 'production'), 'brand/creative/production');
});
await ok('rail, phone and More reach every brand line: areasFor carries the groups', () => v7(() => {
  for (const role of ['owner', 'team', 'client']) {
    const a = M.areasFor('brand', role, { brand: ck(), brands: session().brands });
    assert.deepEqual(a.groups.map(g => g.group), ['Numbers', 'Work'], role);
    assert.deepEqual(a.lines.map(l => l.id), a.groups.flatMap(g => g.lines.map(l => l.id)), role);
    for (const id of [...NUMBERS, ...WORK]) assert.ok(a.lines.some(l => l.id === id), role + ' ' + id);
  }
  const shell = readFileSync(new URL('../shell.js', import.meta.url), 'utf8');
  assert.match(shell, /areaGroups\(r, ss\)\.flatMap/, 'the phone More sheet lists the grouped lines');
}));
await ok('the Overview page links every other tab with its one line', async () => {
  const { overviewRows } = await import('../pages/overview/index.js');
  v7(() => {
    const rows = overviewRows(M.lineOf('reports'), { view: 'brand', brand: 'northlake-golf' });
    assert.deepEqual(rows.map(r => r.id), ['daily', 'weekly', 'monthly', 'recaps', 'documents']);
    assert.equal(rows[0].href, '#/brand/northlake-golf/reports/daily');
    assert.ok(rows.every(r => r.text && !r.text.includes(String.fromCharCode(8212))), 'every row has its line, no long dashes');
  });
  assert.deepEqual(overviewRows(null), []);
});
await ok('the breadcrumb: Area > Tab, none for a line with no tabs', async () => {
  const { crumbParts, railOpenFrom } = await import('../shell.js');
  v7(() => {
    const ads = M.lineOf('ads', nl());
    assert.deepEqual(crumbParts(ads, { id: 'meta' }), { area: 'Ads', first: 'channels', tab: 'Meta' });
    assert.equal(crumbParts(M.lineOf('home'), { id: 'index' }), null);
    assert.equal(crumbParts(M.lineOf('tasks'), { id: 'index' }), null);
  });
  /* the rail: open unless the person folded it; a narrow screen starts folded until they pick */
  assert.equal(railOpenFrom(null, 1440), true);
  assert.equal(railOpenFrom(null, 1024), false);
  assert.equal(railOpenFrom('open', 900), true);
  assert.equal(railOpenFrom('icons', 1920), false);
});
await ok('the rail code: arrows with aria-expanded, flyouts on focus, Escape closes, the pick saved in a try', () => {
  const shell = readFileSync(new URL('../shell.js', import.meta.url), 'utf8');
  assert.match(shell, /class: 'rail-chev', 'aria-expanded'/);
  assert.match(shell, /addEventListener\('focusin'/);
  assert.match(shell, /e\.key === 'Escape'/);
  assert.match(shell, /try \{ saveSetting\(RAIL_KEY/);
  assert.doesNotMatch(shell, /Hide labels/);
  const css = readFileSync(new URL('../v7-system.css', import.meta.url), 'utf8');
  assert.match(css, /transform-origin: 0 22px/, 'the flyout grows from its icon');
  assert.match(css, /scale\(\.95\)/);
  assert.match(css, /prefers-reduced-motion: reduce\) \{\n  :root\[data-look="v7"\] \.rail7/);
});

await ok('review fixes: icon list scrolls, tips in the shared tooltip, crumb shrinks, no height animation, flyout aria', () => {
  const shell = readFileSync(new URL('../shell.js', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../v7-system.css', import.meta.url), 'utf8');
  const menu2 = css.slice(css.indexOf('Menu v2: the rail'));
  assert.doesNotMatch(menu2, /\.rail-list \{[^}]*overflow: visible/, 'the folded list scrolls at every height');
  assert.match(menu2, /\.rail7 \.rail-l::after \{ display: none; \}/, 'no clipped ::after name tips');
  assert.match(shell, /tooltip\(link, \(\) => \(railOpen\(\) \? null : l\.label\)\)/);
  assert.doesNotMatch(menu2, /transition: grid-template-rows/, 'the accordion animates transform and opacity only');
  assert.match(menu2, /\.v7-crumb \{ flex: 0 1 auto; min-width: 0;/);
  assert.match(menu2, /max-width: 1280px\) \{ :root\[data-look="v7"\]\[data-rail="open"\] \.v7-crumb \{ display: none; \}/);
  assert.match(menu2, /\[data-motion="reduced"\] \.rail7 \.rail-s/);
  assert.match(shell, /'aria-haspopup': tabs && folded \? 'true' : null/);
  assert.match(shell, /setTimeout\(go, 120\)/, 'the accordion switch does not wait on frames alone');
  assert.match(shell, /!\(e && e\.detail === 0\)/, 'no slide when folded from the keyboard');
});
await ok('Ask keeps the old page ids for moved pages', async () => {
  const { screenOf } = await import('../pages/ask/model.js');
  v7(() => {
    assert.equal(screenOf({ route: { view: 'brand', brand: 'x', line: 'tasks', tab: 'index' } }).screen_id, 'my-day/index');
    assert.equal(screenOf({ route: { view: 'brand', brand: 'x', line: 'board', tab: 'index' } }).screen_id, 'creative/production');
    assert.equal(screenOf({ route: { view: 'brand', brand: 'x', line: 'files', tab: 'index' } }).screen_id, 'creative/library');
    assert.equal(screenOf({ route: { view: 'brand', brand: 'x', line: 'calendar', tab: 'index' } }).screen_id, 'plan/calendar');
    assert.equal(screenOf({ route: { view: 'brand', brand: 'x', line: 'ads', tab: 'meta' } }).screen_id, 'ads/meta');
  });
});
await ok('renamed summary tabs title themselves Overview in the new look', async () => {
  const pace = (await import('../pages/plan/pace.js')).default, sales = (await import('../pages/store/sales.js')).default, value = (await import('../pages/customers/value.js')).default;
  v7(() => { for (const p of [pace, sales, value]) assert.equal(p.title(), 'Overview'); });
  assert.deepEqual([pace.title(), sales.title(), value.title()], ['Pace', 'Sales', 'Customer value']);
});

done('menu-v2');
