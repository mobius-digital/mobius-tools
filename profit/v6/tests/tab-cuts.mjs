// node tests/tab-cuts.mjs (from profit/v6). The tab cuts (Dec 10 2026, Cole: "too many tabs"): merged tabs draw their
// old tabs one under the other (pages/stack.js), every old address lands on its new tab and part, the old look keeps
// its own tabs, and the duplicate cards are gone (Second order products, Best times to send and the Coming up list on
// Email Overview).
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { useFixtures, ok, done, NL } from './_fixtures.mjs';

await useFixtures();
const M = await import('../menu.js');
const { normalise, BUILT, pageKey, withPart } = await import('../router.js');
const S = await import('../pages/stack.js');
const { session } = await import('../session.js');
const src = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const look = on => { globalThis.location = { search: on ? '?v7=1' : '', hash: '#/', pathname: '/', href: 'http://x/' + (on ? '?v7=1' : '') }; };
const v7 = fn => { look(true); try { return fn(); } finally { delete globalThis.location; } };
const old = fn => { delete globalThis.location; return fn(); };   /* no address: the old look (look.js) */
const nl = () => session().brands.find(b => b.id === NL);

const MERGED = { 'customers/repeat': ['customers/lifecycle', 'customers/retention'], 'store/products-all': ['store/products', 'store/together'],
  'email/campaigns-all': ['email/campaigns', 'email/calendar'], 'email/themes-tests': ['email/themes', 'email/tests'],
  'creative/all-ads': ['creative/what-works', 'creative/themes'], 'ads/credit': ['ads/orders', 'customers/overlap'] };

await ok('the new look: the tab lists, one tab per question', () => v7(() => {
  const tabs = id => M.lineOf(id, nl()).tabs.map(t => t.label);
  assert.deepEqual(tabs('creative'), ['Overview', 'All ads', 'Best ads', 'Tests']);
  assert.deepEqual(tabs('store'), ['Overview', 'Products', 'Offers', 'Website', 'Funnel']);
  assert.deepEqual(tabs('customers'), ['Overview', 'Repeat buyers', 'What they buy next', 'Groups']);
  assert.deepEqual(tabs('email'), ['Overview', 'Campaigns', 'Flows', 'List growth', 'Themes and tests', 'Health']);
  assert.equal(tabs('ads').at(-1), 'Who got credit');
}));

await ok('the old look keeps its own tabs and pages', () => old(() => {
  assert.deepEqual(M.lineOf('customers').tabs.map(t => t.id), ['value', 'overlap']);
  assert.deepEqual(M.lineOf('store').tabs.map(t => t.id), ['sales', 'products', 'website']);
  assert.equal(pageKey(M.lineOf('store'), M.lineOf('store').tabs[1]), 'store/products');
  assert.deepEqual(M.lineOf('email').tabs.map(t => t.id), ['overview', 'campaigns', 'flows']);
}));

await ok('every merged tab is built, its module exists and names its parts; controls are the union of the parts', async () => {
  for (const [key, parts] of Object.entries(MERGED)) {
    assert.ok(BUILT.has(key), key + ' is built');
    assert.ok(existsSync(new URL('../pages/' + key + '.js', import.meta.url)), key + ' exists');
    const s = src('pages/' + key + '.js');
    for (const p of parts) { assert.ok(BUILT.has(p), p + ' is built'); assert.match(s, new RegExp(`key: '${p.replace('/', '\\/')}'`), key + ' holds ' + p); }
    const page = (await import('../pages/' + key + '.js')).default;
    const mods = await Promise.all(parts.map(p => import('../pages/' + p + '.js').then(m => m.default)));
    assert.deepEqual(page.controls, S.stackControls(mods), key + ' controls');
  }
});

await ok('every old address lands on its new tab and part in the new look', () => v7(() => {
  const want = { 'customers/lifecycle': ['customers', 'repeat', 'lifecycle'], 'customers/retention': ['customers', 'repeat', 'retention'],
    'customers/overlap': ['ads', 'orders', 'overlap'], 'store/together': ['store', 'products', 'together'],
    'email/tests': ['email', 'themes', 'tests'], 'email/calendar': ['email', 'campaigns', 'calendar'],
    'creative/themes': ['creative', 'what-works', 'themes'], 'creative/wearing': ['creative', 'what-works', 'wearing'] };
  for (const [from, [line, tab, part]] of Object.entries(want)) {
    const [l, t] = from.split('/');
    assert.deepEqual(M.movedRoute(l, t, true), { line, tab, part }, from);
    const r = normalise({ view: 'brand', brand: nl().slug, line: l, tab: t });
    assert.equal(r.line + '/' + r.tab, line + '/' + tab, from + ' normalises');
  }
  assert.equal(M.movedRoute('customers', 'paths', true), null, 'a tab that stayed does not move');
}));

await ok('the old look sends the new-look tabs back', () => {
  assert.deepEqual(M.movedRoute('ads', 'orders', false), { line: 'customers', tab: 'overlap' });
  assert.deepEqual(M.movedRoute('customers', 'repeat', false), { line: 'customers', tab: 'value' });
  assert.equal(M.movedRoute('customers', 'lifecycle', false), null);
});

await ok('withPart adds the part and keeps the rest of the query', () => {
  assert.equal(withPart('', 'tests'), 'part=tests');
  assert.equal(withPart(undefined, null), undefined);
  assert.equal(withPart('send=abc&month=2026-11', 'calendar'), 'send=abc&month=2026-11&part=calendar');
  assert.equal(withPart('part=x', 'tests'), 'part=tests');
});

await ok('stack: controls in a fixed order once each; sources once each', () => {
  assert.deepEqual(S.stackControls([{ controls: ['attribution', 'range'] }, { controls: ['range', 'compare'] }, null]), ['range', 'compare', 'attribution']);
  assert.deepEqual(S.mergeSources([[{ id: 'tw', name: 'A' }], [{ id: 'tw', name: 'A' }, { id: 'klaviyo', name: 'K' }], null]), [{ id: 'tw', name: 'A' }, { id: 'klaviyo', name: 'K' }]);
});

await ok('the parts that ignore the dates say so', () => {
  assert.match(src('pages/customers/repeat.js'), /id: 'retention'[^}]*note: ALL_TIME/);
  assert.match(src('pages/email/campaigns-all.js'), /id: 'calendar'[^}]*note:/);
  assert.match(src('pages/email/themes-tests.js'), /id: 'tests'[^}]*note:/);
  assert.match(src('pages/ads/credit.js'), /id: 'overlap'[^}]*note:/);
});

await ok('the duplicates are gone, nothing lost', () => {
  assert.doesNotMatch(src('pages/customers/value7.js'), /title: 'Second order products'/, 'Overview has no copy of What they buy next');
  assert.match(src('pages/customers/paths.js'), /categoryCard\(/, 'the category view moved to What they buy next');
  assert.doesNotMatch(src('pages/email/v7.js').match(/export function overviewV7[\s\S]*?\n}\n/)[0], /whenCard\(/, 'one Best times to send');
  assert.match(src('pages/email/themes.js'), /When sends do best/);
  assert.doesNotMatch(src('pages/email/v7.js').match(/function scheduledCard[\s\S]*?\n}\n/)[0], /upRows\(/, 'Coming up lists the sends on Campaigns only');
  assert.match(src('pages/creative/ww7.js'), /id: 'part-wearing'/, 'old Wearing out links land on Fatigued ads');
});

done('tab-cuts.mjs');
