// node tests/clients-v7.mjs (from profit/v6). Client logins on the new app (Cole, Dec 7 2026): a client login boots
// here (no early gate, no forward to v5) in the new look, reads only its own brand, its menu holds only the client-safe
// lines (menu.js CLIENT_LINES, plus Requests), and a typed team page lands on its own Home with a plain note. What the
// old app still holds for a client is one plain link (clientOldLinks). Team-only reads and writes stay off its screen.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ok, done } from './_fixtures.mjs';
import { setSession, session, can } from '../session.js';
import { menuFor, lineOf, canOpen, CLIENT_LINES, clientOldLinks, setFeatures } from '../menu.js';
import { gateFor, sessionChange } from '../pages/signin/model.js';
import { lookFrom } from '../look.js';
import { suggestionsFor } from '../pages/ask/model.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = f => fs.readFileSync(path.join(ROOT, f), 'utf8');

const OWN = { id: 'brand_northlake_golf', name: 'Northlake Golf', slug: 'northlake-golf' };
const OTHER = { id: 'brand_copper_kettle_pets', name: 'Copper Kettle Pets', slug: 'copper-kettle-pets' };
const CLIENT_ME = { email: 'dana@example.com', role: 'client', client: { name: 'Dana', brands: [{ id: OWN.id, name: OWN.name }] } };
const asClient = () => setSession({ me: CLIENT_ME, brands: [OWN], brand: null, preview: null, asClient: false });
const asTeam = () => setSession({ me: { email: 'avery@example.com', role: 'team' }, brands: [OWN, OTHER], brand: null, preview: null, asClient: false });

await ok('a client login boots into this app: the gate lets it in, no early forward, always the new look', () => {
  assert.equal(gateFor(CLIENT_ME), 'in');
  assert.equal(sessionChange({ hadEmail: 'x@example.com', hasToken: true, me: CLIENT_ME }), 'swap', 'another tab signing a client in swaps, never sends it to v5');
  const app = src('app.js');
  assert.ok(!/get\(LS\.role\) === 'client'\) return gate/.test(app), 'no forward on the saved client mark');
  assert.match(app, /L\.setClientLook\(ss\.role === 'client' \|\| !!ss\.asClient\)/, 'the look is set for a client before the shell draws');
  assert.equal(lookFrom('0', 'v6', true), 'v7', 'a client gets the new look whatever was saved');
  /* the agency's settings read is refused to a client: never asked */
  assert.match(app, /client \? \{\} : read\('\/api\/settings'/);
});

await ok('a client sees only its own brand: the session, the brand on screen, another brand\'s address', async () => {
  const s = asClient();
  assert.equal(s.role, 'client');
  assert.deepEqual(s.brands.map(b => b.id), [OWN.id]);
  assert.equal(can(s), false, 'no write button for a client');
  const { normalise } = await import('../router.js');
  const home = normalise({ view: 'brand', brand: 'all', line: 'home', tab: 'index' });
  assert.deepEqual([home.view, home.brand, home.line], ['brand', OWN.slug, 'home'], '"all" is its own brand, never All brands');
  const other = normalise({ view: 'brand', brand: OTHER.slug, line: 'home', tab: 'index' });
  assert.equal(other.missing, true, 'another brand\'s slug is "Brand not found", never its numbers');
  /* the brand switcher lists the session's brands only (shell.js) */
  assert.match(src('shell.js'), /const one = ss\.role === 'client' && brands\.length < 2;/);
});

await ok('the client menu holds only client-safe lines, Requests included, never Creators or an agency line', () => {
  asClient();
  setFeatures({ creatorProgram: true });
  const lines = menuFor('brand', 'client', { brand: OWN }).flatMap(g => g.lines.map(l => l.id));
  assert.deepEqual(lines, ['home', 'ads', 'creative', 'store', 'email', 'customers', 'plan', 'reports', 'changes', 'requests']);
  assert.ok(lines.every(id => CLIENT_LINES.includes(id)));
  assert.ok(!lines.includes('creators'), 'Creators is the team\'s queue');
  for (const id of ['all-brands', 'meetings', 'production', 'team', 'money', 'clients', 'approvals', 'automations', 'notes', 'tracking', 'creators', 'data', 'design', 'gallery', 'kit'])
    assert.equal(canOpen(lineOf(id), 'client'), false, id + ' is closed to a client');
  for (const id of CLIENT_LINES) assert.ok(lineOf(id), id + ' is a real line');
  /* the team keeps its menu: Requests stays off it (opened by address) and Creators shows with the switch on */
  asTeam();
  const team = menuFor('brand', 'team', { brand: OWN }).flatMap(g => g.lines.map(l => l.id));
  assert.ok(!team.includes('requests') && team.includes('creators') && team.includes('all-brands'));
  setFeatures({});
});

await ok('a typed team page sends a client to its own Home, with a plain "not available" note', async () => {
  asClient();
  const { normalise } = await import('../router.js');
  for (const r of [{ view: 'agency', brand: 'all', line: 'clients', tab: 'index' }, { view: 'brand', brand: OWN.slug, line: 'creators', tab: 'review' },
    { view: 'brand', brand: OWN.slug, line: 'tracking', tab: 'index' }, { view: 'brand', brand: OWN.slug, line: 'money', tab: 'index' }, { top: 'data', view: 'brand', line: 'data', tab: 'index' }]) {
    const n = normalise(r);
    assert.deepEqual([n.view, n.brand, n.line, !!n.top], ['brand', OWN.slug, 'home', false], JSON.stringify(r));
  }
  const ok7 = normalise({ view: 'brand', brand: OWN.slug, line: 'requests', tab: 'index' });
  assert.equal(ok7.line, 'requests', 'Requests opens for a client');
  assert.match(src('router.js'), /session\(\)\.role === 'client' && !route\.top && \(raw\.top \|\| \(raw\.line && raw\.line !== route\.line\)\)\) \{[^}]*'That page is not available on your login\. '/);
});

await ok('what the old app still holds: one plain link (and Get started for a brand on setup), a real client only', () => {
  const s = asClient();
  assert.deepEqual(clientOldLinks(s).map(l => [l.id, l.href]), [['old-app', '../v5/']]);
  const held = setSession({ me: { ...CLIENT_ME, client: { ...CLIENT_ME.client, brands: [...CLIENT_ME.client.brands, { id: 'brand_new', name: 'New Brand' }], onboarding: { gated: true, all_gated: false, slug: 'new-brand', brand: 'brand_new' } } } });
  assert.deepEqual(clientOldLinks(held).map(l => l.label)[0], 'Finish setting up New Brand');
  assert.equal(clientOldLinks(held)[0].href, '../v5/#/brand/new-brand/get-started/index');
  assert.deepEqual(clientOldLinks({ ...held, preview: { email: 'dana@example.com' } }), [], 'See as client: none (it would open the old app as the owner)');
  assert.deepEqual(clientOldLinks(asTeam()), []);
  assert.match(src('shell.js'), /\.\.\.clientOldLinks\(ss\)\.map\(l => link\(l\.label, l\.icon, l\.href\)\)/);
  assert.match(src('shell.js'), /\.\.\.clientOldLinks\(ss\)\.map\(l => row\(l, l\.href\)\)/);
});

await ok('team-only reads and writes stay off a client page: Google ad groups, Turn off ads on Products, Ask wording', async () => {
  asClient();
  const g = src('pages/ads/google7.js');
  assert.match(g, /const teamTree = !clientView\(\);/);
  assert.match(g, /if \(teamTree\) googleTree\(brand, win\)/, '/api/google/ads-tree is never asked for a client');
  const P = await import('../pages/store/products7.js');
  const out = { status: 'out' };
  const { setMode } = await import('../modes.js');
  setMode('rules');   // the button only shows outside Data only: prove the role is what hides it
  asTeam();
  assert.equal(P.canTurnOff({ id: OWN.id }, out), true, 'the team gets it in My rules');
  asClient();
  const { modeFor } = await import('../modes.js');
  assert.equal(modeFor({ id: OWN.id }), 'data', 'a client is Data only even when this browser kept My rules: no ad calls on Home or Ads');
  assert.equal(P.canTurnOff({ id: OWN.id }, out), false, 'a client never gets the Meta turn off button');
  setMode('data');
  const qs = suggestionsFor({ line: 'reports' }, OWN, { client: true }).concat(suggestionsFor({ line: 'changes' }, OWN, { client: true }));
  assert.ok(!qs.some(q => /tell the client|undo/i.test(q)), qs.join(' | '));
  assert.ok(suggestionsFor({ line: 'reports' }, OWN).some(q => /tell the client/.test(q)), 'the team keeps its own');
  asTeam();
});

await ok('Creative > Library: a client (no Add button) never reads the word "null" in the card head', () => {
  assert.match(src('pages/creative/lib7.js'), /headActs\.replaceChildren\(\.\.\.\[[\s\S]*?write \? btn\('Add a reference ad'[^\]]*\]\.filter\(Boolean\)\)/);
});

await ok('follow-up nits: the last address is per login, the note names Sale day, no dead Suggestions switch', async () => {
  const R = await import('../router.js');
  asClient();
  const own = R.href(R.normalise({ view: 'brand', brand: OWN.slug, line: 'ads', tab: 'index' }));
  assert.equal(R.lastFor(own), own, 'the client\'s own last page opens');
  assert.equal(R.lastFor('#/brand/' + OTHER.slug + '/home/index'), null, 'the team\'s last brand on this browser: silently dropped');
  assert.equal(R.lastFor('#/brand/' + OWN.slug + '/creators/review'), null, 'a team page: silently dropped');
  assert.equal(R.lastFor(null), null);
  asTeam();
  assert.equal(R.lastFor('#/brand/' + OTHER.slug + '/home/index'), '#/brand/' + OTHER.slug + '/home/index', 'the team keeps its last brand');
  assert.match(src('router.js'), /route\.line === 'sale-day' \? 'Showing Sale day\.' : 'Showing your Home\.'/);
  assert.match(src('router.js'), /history\.replaceState\(null, '', lastFor\(last\) \|\| href\(normalise\(\{\}\)\)\)/);
  assert.match(src('shell.js'), /if \(!\(\(S\.session \|\| \{\}\)\.role === 'client' \|\| \(S\.session \|\| \{\}\)\.asClient\)\) \{ const box = h\('div', \{ class: 'chipset' \}\); set\(box, \[\{ id: 'data', label: 'Data only' \}/);
  assert.match(src('pages/profile/v7.js'), /fixedData \? null : row\('Suggestions', modeNote, mode\)/);
});

done('clients-v7.mjs');
