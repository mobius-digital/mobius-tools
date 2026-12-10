// node tests/backoffice-v7.mjs (from profit/v6). Back office step 1: the page's pure parts (words, filters, the up/down
// state), the page-side error reporter's filters, the menu line is owner only and built, and the write is wired.
import assert from 'node:assert/strict';
import { ok, done } from './_fixtures.mjs';
import * as M from '../pages/backoffice/model.js';
import { sampleBackoffice } from '../pages/backoffice/sample.js';
import { worthSending, buildOf } from '../errors.js';
import { BUILT } from '../router.js';
import { lineOf } from '../menu.js';
import { RELEASES } from '../whatsnew.js';
import { APP_NAME } from '../config.js';

globalThis.location = { search: '?v7=1', href: 'http://x/?v7=1', hash: '' };

await ok('percent and minutes read plainly', () => {
  assert.equal(M.pct(1), '100%');
  assert.equal(M.pct(0.99876), '99.8%');
  assert.equal(M.pct(null), 'No checks yet');
  assert.equal(M.minutes(45), '45 min');
  assert.equal(M.minutes(130), '2 hr 10 min');
  assert.equal(M.minutes(120), '2 hr');
});
await ok('up, down, quiet and the answer line', () => {
  const now = Date.parse('2026-12-10T12:00:00Z');
  const at = m => new Date(now - m * 60e3).toISOString();
  assert.equal(M.nowState({ set_up: false }, now), 'off');
  assert.equal(M.nowState({ set_up: true, last_check: null }, now), 'quiet');
  assert.equal(M.nowState({ set_up: true, last_check: { at: at(5), ok: 1 } }, now), 'up');
  assert.equal(M.nowState({ set_up: true, last_check: { at: at(5), ok: 0 } }, now), 'down');
  assert.equal(M.nowState({ set_up: true, last_check: { at: at(45), ok: 1 } }, now), 'quiet');
  assert.equal(M.answerLine({ uptime: { set_up: true, last_check: { at: at(5), ok: 1 } }, summary: { open: 0 } }, now), APP_NAME + ' is up, and nothing is breaking.');
  assert.equal(M.answerLine({ uptime: { set_up: false }, summary: { open: 2 } }, now), 'The uptime check is not switched on yet, and 2 errors are open.');
});
await ok('error rows, people and places', () => {
  const d = sampleBackoffice();
  assert.equal(M.errorRows(d.errors, 'open').length, 3);
  assert.equal(M.errorRows(d.errors, 'fixed').length, 1);
  assert.equal(M.errorRows(d.errors, 'all')[3].open, false, 'open ones first');
  assert.equal(M.peopleWords([]), 'No one signed in');
  assert.equal(M.peopleWords(['a']), '1 person');
  assert.equal(M.placeWords('#/ads/meta'), 'Ads > Meta');
  assert.equal(M.placeWords('#/sale-day'), 'Sale day');
  assert.equal(M.placeWords('GET /api/x'), 'GET /api/x');
  assert.match(M.outageWords({ from: 'x', to: null, minutes: 12, why: 'Site answered 522' }), /^Down now for 12 min/);
});
await ok('the page reporter skips noise and reads the build', () => {
  assert.equal(worthSending('Script error.', '', 'https://mobiuslocus.com'), false);
  assert.equal(worthSending('ResizeObserver loop completed with undelivered notifications.', '', ''), false);
  assert.equal(worthSending('x is undefined', 'chrome-extension://abc/x.js', 'https://mobiuslocus.com'), false);
  assert.equal(worthSending('x is undefined', 'https://cdn.other.com/a.js', 'https://mobiuslocus.com'), false);
  assert.equal(worthSending('x is undefined', 'https://mobiuslocus.com/_v/abc123/profit/v6/app.js', 'https://mobiuslocus.com'), true);
  assert.equal(buildOf('https://mobiuslocus.com/_v/a1b2c3d4e5f6/profit/v6/errors.js'), 'a1b2c3d4e5f6');
  assert.equal(buildOf('http://localhost/profit/v6/errors.js'), null);
});
await ok('menu line is owner only, built, and on What’s new', () => {
  assert.ok(BUILT.has('backoffice/index'));
  const line = lineOf('backoffice');
  assert.ok(line, 'menu line exists');
  assert.equal(line.who, 'owner');
  assert.ok(RELEASES.some(r => r.items.some(i => i.id === 'backoffice' && i.who === 'owner')));
});
await ok('no em dashes', async () => {
  const { readFileSync } = await import('node:fs');
  for (const f of ['../pages/backoffice/index.js', '../pages/backoffice/model.js', '../pages/backoffice/sample.js', '../errors.js']) {
    assert.ok(!/\u2014/.test(readFileSync(new URL(f, import.meta.url), 'utf8')), f + ' has an em dash');
  }
});
await ok('releases: grouped app parts first, words for where each came from, drift in the answer line', () => {
  const d = sampleBackoffice('');
  const g = M.releaseGroups(d.releases.list);
  assert.equal(g[0].target, 'mobiuslocus-site');
  assert.equal(g[0].rows[0].message, 'Back office step 1: errors and uptime');
  assert.equal(M.kindWords({ kind: 'hand' }), 'Deployed by hand');
  assert.match(M.kindWords({ kind: 'rollback', by_who: 'a@b.c' }), /Rolled back by a@b\.c/);
  assert.match(M.releasesAnswer(d.releases), /did not ship from main/);
  assert.match(M.answerLine(d), /engine \(account health\) is running code that did not ship from main/);
  assert.match(M.releasesAnswer({ set_up: true, list: [{ target: 'x' }], drift: [] }), /Everything live shipped from main/);
  assert.equal(M.releasesAnswer({ set_up: false }), 'Releases are not being recorded yet.');
  assert.equal(M.targetWords('ledger-worker'), 'ledger-worker');
});
await ok('test copy: production card lists main and previews, the test copy lists what it held', async () => {
  const d = sampleBackoffice('');
  assert.match(M.testCopyAnswer(d.test_copy, x => 'then'), /runs main as of then\. 1 pull request has a preview/);
  const h = sampleBackoffice('held').test_copy;
  assert.match(M.testCopyAnswer(h), /held 2 calls/);
  assert.equal(M.heldWords(h.held[0]), 'POST slack.com/api/chat.postMessage: sends a message or payment');
  assert.match(M.testCopyAnswer(sampleBackoffice('off').test_copy), /Nothing has shipped/);
  const { testWorkers } = await import('../config.js');
  assert.equal(testWorkers('mobiuslocus.com'), null);
  assert.match(testWorkers('pr-7-mobiuslocus-site-staging.mobius-digital.workers.dev').profit, /^https:\/\/pr-7-.*-profit-staging\./);
  assert.match(testWorkers('dev.mobiuslocus.com').ah, /-account-health-staging\./);
});

await ok('jobs: a failing job is named, the answer line says it, a quiet day says all worked', async () => {
  const d = sampleBackoffice('');
  assert.match(M.jobsAnswer(d.jobs), /shopDaily has failed 4 runs in a row/);
  assert.match(M.answerLine(d), /1 job keeps failing\./);
  assert.match(M.jobWords(d.jobs.jobs[0], () => 'then'), /^shopDaily: failed its last 4 runs: Shopify answered 429 \(last worked then\)$/);
  assert.match(M.timerWords(d.jobs.timers[1], () => '14 min ago'), /^Every hour: ran 14 min ago$/);
  assert.match(M.jobsAnswer(sampleBackoffice('empty').jobs), /all 3 jobs worked/);
  assert.match(M.jobsAnswer(sampleBackoffice('off').jobs), /not recorded yet/);
  const late = { recorded: true, timers: [{ label: 'Every hour', late: true }], jobs: [], late: ['hourly'], failing: [] };
  assert.match(M.jobsAnswer(late), /^Every hour has not run on time/);
});

await ok('usage: the cards say the most used page, quiet clients and the Claude bill per feature', async () => {
  const d = sampleBackoffice('');
  assert.match(M.usageAnswer(d.usage, 'the app'), /^Home is the most used page \(412 opens by 9 people in 30 days\)\. 4 people have used the app, 2 of them client logins\. 1 client login has not opened anything this week\.$/);
  assert.equal(M.pageWords('ads/meta'), 'Ads > Meta'); assert.equal(M.pageWords('creative/index'), 'Creative'); assert.equal(M.pageWords(''), 'Home');
  assert.match(M.personWords(d.usage.people[2], () => 'then'), /^jo@example\.com \(client\): 64 opens on 11 days, mostly Home, last then$/);
  assert.match(M.spendAnswer(d.usage.spend), /^Claude cost \$13\.93 in the last 7 days and \$1\.99 today\. Strategist is the biggest part: \$41\.20 of \$53\.02 since 2026-11-11\.$/);
  assert.match(M.featureWords(d.usage.spend.features[0]), /^Strategist: \$41\.20, 212 calls \(\$11\.40 this week\), mostly claude-opus-5-5$/);
  assert.equal(M.usd(1204.4), '$1,204');
  const off = sampleBackoffice('off').usage;
  assert.match(M.usageAnswer(off), /not recorded yet/); assert.match(M.spendAnswer(off.spend), /not recorded yet/);
  const { shouldSend } = await import('../usage.js');
  const seen = new Map();
  assert.equal(shouldSend('#/home', 1000, seen), true);
  seen.set('#/home', 1000);
  assert.equal(shouldSend('#/home', 30000, seen), false, 'once a minute per page');
  assert.equal(shouldSend('#/home', 70000, seen), true);
  for (const o of [{ sample: true }, { local: true }, { previewing: true }, { signedIn: false }]) assert.equal(shouldSend('#/x', 1, new Map(), o), false);
});

await ok('labs: a lab line shows to the owner and to the people picked, never to a client or See as client', async () => {
  const { labOn, labLines } = await import('../menu.js');
  const { setSession } = await import('../session.js');
  assert.equal(labOn(null), true, 'a line with no lab is not held back');
  setSession({ me: { role: 'owner', email: 'pat@example.com' }, asClient: false, preview: null });
  assert.equal(labOn('new-reports'), true);
  setSession({ asClient: true });
  assert.equal(labOn('new-reports'), false, 'See as client hides labs');
  setSession({ me: { role: 'team', email: 'sam@example.com', labs: ['new-reports'] }, asClient: false });
  assert.equal(labOn('new-reports'), true); assert.equal(labOn('studio-v2'), false);
  setSession({ me: { role: 'team', email: 'lee@example.com' } });
  assert.equal(labOn('new-reports'), false);
  setSession({ me: { role: 'client', email: 'jo@example.com', labs: ['new-reports'] } });
  assert.equal(labOn('new-reports'), false, 'a client never sees a lab');
  setSession({ me: { role: 'owner', email: 'pat@example.com' } });
  assert.ok(Array.isArray(labLines()));
  const rows = M.labRows({ 'new-reports': ['sam@example.com'], old: [] }, [{ id: 'new-reports', line: 'reports', label: 'Reports' }]);
  assert.deepEqual(rows.map(r => r.id), ['new-reports', 'old'], 'marked labs first');
  assert.match(M.labsAnswer(rows), /^1 unfinished screen is behind a lab, open to 1 person besides you\.$/);
  assert.match(M.labsAnswer([]), /No screen is behind a lab/);
  assert.deepEqual(M.emailsFrom('Al@example.com, al@example.com; nope bo@example.com'), ['al@example.com', 'bo@example.com']);
});

await ok('who changed what: places and bodies read plainly', () => {
  const d = sampleBackoffice('');
  assert.equal(M.changePlace('/api/meta/write'), 'Meta ad change');
  assert.equal(M.changePlace('/api/accounts/brand_x'), 'Brand settings');
  assert.equal(M.changePlace('/api/something/new'), 'something/new');
  assert.equal(M.bodyWords('{"act":"x","budget":50}'), 'act: x, budget: 50');
  assert.equal(M.bodyWords('"a file"'), 'a file');
  assert.ok(M.bodyWords(JSON.stringify({ note: 'a'.repeat(300) })).length <= 140);
  assert.match(M.auditAnswer(d.audit), /^3 people changed things in the last 30 days, most of all pat@example\.com \(14\)\.$/);
  assert.match(M.auditAnswer(sampleBackoffice('empty').audit), /^Nothing changed yet/);
});

done('backoffice-v7');
