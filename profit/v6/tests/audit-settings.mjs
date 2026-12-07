// node tests/audit-settings.mjs (from profit/v6). The Dec 6 audit fixes on Ask, Agency settings, the bell, Profile,
// Brand settings and the client look (audit/group-C.md 9, 11, 28 to 31, 39, 42 to 44, 49 to 52): the pure parts, plus
// the source rules that keep a fixed bug from coming back.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as AG from '../pages/settings/agency-model.js';
import { agencySample } from '../pages/settings/agency-sample.js';
import { v6Home, hrefFor, dueWord, fromRequests } from '../bell-model.js';
import { asUtc, newest, readAnswer } from '../pages/settings/model.js';
import { collectionRows } from '../pages/settings/categories-model.js';
import { lookFrom } from '../look.js';
import { whoName } from '../session.js';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const src = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
let n = 0, bad = 0;
const ok = (name, fn) => { n++; try { fn(); console.log('ok   ' + name); } catch (e) { bad++; console.log('FAIL ' + name + '\n     ' + e.message); } };

ok('9: Ask send button is a small round button beside a full-width box, and My day no longer owns the kit\'s "md" size class', () => {
  const css = src('pages/ask/ask7.js');
  assert.match(css, /\.ask-row \.btn\.ask-send/);
  assert.match(css, /flex: 0 0 48px/);
  assert.match(css, /min-width: 0/);
  assert.match(src('pages/ask/panel.js'), /cls: 'ask-send'/);
  const md = src('pages/my-day/style.js');
  assert.ok(!/(^|[\s,}])\.md(?![-\w])/m.test(md), 'no bare .md selector: it matched every md-size button once My day had loaded');
  assert.match(src('pages/my-day/index.js'), /md-page/);
});

ok('11: Agency settings has six tabs, an unknown tab falls back to Connections, and every sample route answers', () => {
  assert.deepEqual(AG.TABS.map(t => t.id), ['connections', 'team', 'clients', 'ai', 'sending', 'messages', 'ads']);
  assert.equal(AG.tabFor('nope'), 'connections');
  for (const p of ['/api/integrations', '/api/team', '/api/clients?act=all', '/api/ask/settings', '/api/settings']) assert.ok(agencySample(p), p);
  const c = AG.connectionsModel(agencySample('/api/integrations'));
  assert.equal(c.agency[0].state, 'warn', 'worst first');
  assert.equal(AG.toolLine({ of: 2, ok: 1, missing: ['Summit Sticks'] }), '1 of 2 brands. Not on Summit Sticks.');
  assert.equal(AG.inviteBody({ email: 'a@example.com', brands: ['x'] }).body.send, false, 'never an email from this screen');
  assert.ok(AG.teamBody({ email: 'nope' }).error);
  assert.deepEqual(AG.settingBody('morningHour', 9), { morningHour: 9 });
  assert.equal(AG.settingBody('morningHour', 30), null);
  assert.equal(AG.hourWord(13), '1:00 PM Central');
  assert.ok(AG.isDemo({ name: 'Harborline Supply' }) && AG.isDemo({ id: 'demo_x' }));
});

ok('11: the bell never sends anyone into the old app; each old page has its v6 home', () => {
  assert.equal(v6Home('#/agency/all/a-settings/integrations'), '#/agency/all/settings/index?s=connections');
  assert.equal(v6Home('#/agency/all/a-settings/team'), '#/agency/all/settings/index?s=team');
  assert.equal(v6Home('#/agency/all/a-requests'), '#/agency/all/clients/index?tab=requests');
  assert.equal(v6Home('#/brand/bonk/production'), '#/brand/bonk/creative/production');
  for (const t of [{ to: 'alert', page: 'a-settings/integrations' }, { v5: '#/agency/all/a-status' }, { to: 'calls' }]) assert.ok(!/v5/.test(hrefFor(t)), JSON.stringify(t));
  assert.ok(!/\.\.\/v5\//.test(src('pages/clients/clients7.js').match(/INVITE_HREF = [^;]+/)[0]));
});

ok('31: Connections answers from the reads, in real time zones', () => {
  assert.equal(asUtc('2026-12-07 01:00:00'), '2026-12-07T01:00:00Z', 'D1 time is UTC');
  assert.equal(asUtc('2026-12-07T01:00:00-06:00'), '2026-12-07T01:00:00-06:00');
  assert.equal(newest('2026-10-08T22:04:00Z', '2026-12-06T19:50:00Z', null), '2026-12-06T19:50:00Z', 'the newer read wins');
  const now = Date.parse('2026-12-06T20:00:00Z');
  const rows = [{ lastSync: '2026-12-06T19:00:00Z' }, { lastSync: null }, { lastSync: '2026-10-08T22:04:00Z' }];
  const a = readAnswer(rows, now);
  assert.match(a, /^1 of 3 read in the last 2 days\. 1 has never reported a read\./);
  assert.ok(!/Every source is reading/.test(a));
  assert.equal(readAnswer([{ lastSync: '2026-12-06T19:00:00Z' }], now), 'Every source read in the last 2 days.');
});

ok('49: collections can be found, and twins are told apart', () => {
  const store = { collections: [{ id: 1, title: 'Apparel', handle: 'apparel' }, { id: 2, title: 'Apparel', handle: 'apparel-1' }, { id: 3, title: 'Hats', count: 4 }] };
  assert.deepEqual(collectionRows(store).map(r => r.label), ['Apparel (apparel)', 'Apparel (apparel-1)', 'Hats']);
  assert.deepEqual(collectionRows(store, 'ha').map(r => r.id), ['3']);
  const cat = src('pages/settings/categories7.js');
  assert.match(cat, /show\.hidden = !rows\.length/, 'no empty card on the right');
});

ok('50, 51: Store source in plain words and dates; a clear line when store MER has no goal of its own', () => {
  const v7 = src('pages/settings/v7.js');
  assert.ok(!/'Rows since '/.test(v7));
  assert.match(v7, /Tracking since ' \+ plainDay/);
  assert.match(v7, /No store MER goal for this month/);
});

ok('39: a client login and See as client get the new look whatever was saved', () => {
  assert.equal(lookFrom('0', 'v6', true), 'v7');
  assert.equal(lookFrom(null, null, false), 'v7'); assert.equal(lookFrom(null, 'v6', false), 'v6');
  assert.match(src('app.js'), /setClientLook\(ss\.role === 'client' \|\| !!ss\.asClient\)/);
});

ok('43, 44: the profile menu names the person and folds the build pages', () => {
  assert.equal(whoName({ name: 'Pat Lee' }), 'Pat Lee');
  assert.equal(whoName({ email: 'pat@example.com' }), 'Pat');
  assert.equal(whoName({}), '');
  const sh = src('shell.js');
  assert.match(sh, /'menu-build'/);
  assert.match(sh, /'Build pages'/);
  assert.match(src('pages/profile/v7.js'), /SHOW_ITEMS = \[\{ id: 'data', label: 'Data only' \}, \{ id: 'on', label: 'Suggestions' \}\]/, 'the top bar\'s two choices');
});

ok('42: the rail scrolls its page list on short windows so the profile button stays on screen; Clients has its own icon', () => {
  assert.match(src('v7-system.css'), /@media \(max-height: 720px\)[^}]*\.rail > \.rail-nav:first-of-type \{ flex: 1 1 auto; min-height: 0; overflow-y: auto/);
  assert.ok(!/L\('clients'[^\n]*'board'/.test(src('menu.js')), 'Clients does not share Production\'s icon');
});

ok('52: a late row says since when, in words', () => {
  assert.equal(dueWord('2026-11-19'), 'Thu, Nov 19');
  assert.equal(dueWord('Thu, Nov 19'), 'Thu, Nov 19');
});

ok('30: no dated "until Dec 5" line on Profile', () => {
  assert.match(src('pages/profile/v7.js'), /Also a Slack DM until/);   /* stripped from any note the worker still sends */
  assert.ok(!/until Dec 5/.test(fs.readFileSync(path.join(ROOT, '../../account-health/worker/src/notify.js'), 'utf8')));
});

/* ---------- review of #547 ---------- */
ok('review 1: a client\'s request row opens a page a client can open; the team\'s opens Clients > Requests', () => {
  const brand = { id: 'brand_bonk_golf', slug: 'bonk-golf', name: 'Bonk Golf' };
  const rq = { items: [{ id: 'r1', kind: 'approval', status: 'open', title: 'Approve the BF ads', created_at: '2026-12-06T15:00:00Z' }] };
  const href = fromRequests(rq, brand, { brands: [brand] }).needs[0].btn.href;
  assert.ok(!/#\/agency\//.test(href), 'never an agency page for a client: ' + href);
  assert.equal(href, '#/brand/bonk-golf/requests/index?item=r1', 'v6 Requests, never the old app (2026-12-07)');
  assert.equal(hrefFor({ to: 'requests', act_id: brand.id }, [brand]), '#/agency/all/clients/index?tab=requests');
  assert.equal(v6Home('#/agency/all/a-settings/messages'), '#/agency/all/settings/index?s=messages', 'the Messages catalog has its own tab');
});

ok('review 3: the v5 Agency settings features have model homes (senders, quiet jobs, pause, Messages, usage by day)', () => {
  const L = AG.SENDER_VALUES[0];
  const senders = { all: null, kinds: { a: 'cole' }, mailbox: false, resolved: { a: { who: 'cole', label: 'A' }, b: { who: L, label: 'B', locked: true, why: 'x' }, c: { who: L, label: 'C', email: true } } };
  const rows = AG.senderRows(senders);
  assert.deepEqual(rows.map(r => [r.kind, r.who, r.locked, r.noApp]), [['a', 'cole', false, false], ['b', L, true, false], ['c', 'cole', false, true]]);
  assert.deepEqual(AG.senderBody(senders, 'a', L), { all: null, kinds: { a: L } });
  assert.deepEqual(AG.senderBody(senders, 'b', 'cole'), { all: null, kinds: { a: 'cole' } }, 'a locked row never changes');
  assert.deepEqual(AG.settingBody('senders', { all: null, kinds: { a: L } }), { senders: { all: null, kinds: { a: L } } });
  assert.deepEqual(AG.settingBody('job:todayPost', false), { jobs: { todayPost: false } });
  assert.deepEqual(AG.jobRows({ jobs: [{ id: 'x', name: 'X', switch_on: false }] }).map(j => [j.id, j.on]), [['x', false]]);
  assert.deepEqual(AG.pauseRows({ brands: [{ id: 'b', name: 'B', status: 'paused' }, { id: 'demo_x', name: 'D', status: 'demo' }] }), [{ id: 'b', name: 'B', paused: true }]);
  assert.equal(AG.catalogGroups({ groups: ['G'], entries: [{ id: 'm', group: 'G', name: 'M', status: 'keep' }] })[0].rows[0].status, 'Keep');
  assert.deepEqual(AG.usageModel({ by_day: [{ day: '2026-12-01', answers: 3, cost: 0.2 }] }).days, [{ day: '2026-12-01', answers: 3, cost: 0.2 }]);
});

ok('review 4: "last signed in" is a Chicago day, never the UTC date', () => {
  assert.equal(AG.chicagoDay('2026-12-07T02:00:00Z'), '2026-12-06', '8pm Chicago on Dec 6');
  assert.equal(AG.chicagoDay('2026-12-07 02:00:00'), '2026-12-06', 'a D1 time is UTC');
  assert.equal(AG.chicagoDay('2026-12-05'), '2026-12-05');
  const rows = AG.clientLoginsModel({ clients: [{ email: 'c@example.com', brands: ['b'], last_seen: '2026-12-07T02:00:00Z' }] }, [{ id: 'b', name: 'B' }], '2026-12-06');
  assert.equal(rows[0].people[0].seen, 'Signed in today');
});

console.log(bad ? `audit-settings: ${n - bad} passed, ${bad} failed` : `audit-settings: ${n} passed, 0 failed`);
process.exit(bad ? 1 : 0);
