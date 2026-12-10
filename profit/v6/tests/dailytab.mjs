// node tests/dailytab.mjs (from profit/v6). Reports > Daily (pages/reports/daily.js, 2026-12-09): a tab of the real app
// next to Weekly and Monthly, built on the report's v7 parts; it reads the signed-in GET /api/daily-view?act= on the
// account-health worker (never the token route, never report.html); the page model: total vs forecast, spend vs
// forecast, MER vs goal, cost per new customer, day before / day after inside the window, yesterday named as such.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ok, done } from './_fixtures.mjs';
import { menuFor } from '../menu.js';
import { BUILT } from '../router.js';
import { dailyModel, daySentence } from '../pages/reports/daily.js';
import { sampleDaily } from '../pages/reports/publicdaily.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const src = fs.readFileSync(path.join(HERE, '..', 'pages', 'reports', 'daily.js'), 'utf8');

await ok('Daily is a Reports tab beside Weekly and Monthly, for the team and a client, and its module is built', () => {
  for (const role of ['owner', 'team', 'client']) {
    const rep = menuFor('brand', role).flatMap(g => g.lines).find(l => l.id === 'reports');
    assert.ok(rep, role);
    assert.deepEqual(rep.tabs.map(t => t.id).slice(0, 3), ['daily', 'weekly', 'monthly'], role);
  }
  assert.ok(BUILT.has('reports/daily'));
});

await ok('it reads the signed-in route by brand, through data.js, on the account-health worker', () => {
  assert.match(src, /read\('\/api\/daily-view\?act=' \+ encodeURIComponent\(b\.id\)/);
  assert.match(src, /worker: 'ah'/);
  assert.ok(!/report\.html|\/api\/daily-view\//.test(src.replace(/^\s*(\/\/|\/\*|\*).*$/gm, '')), 'not the token route or the standalone page');
  assert.ok(!/fetch\(/.test(src), 'no network call outside data.js');
});

await ok('the model: yesterday, the day stepper inside the window, the four numbers against forecast and goal', () => {
  const a = sampleDaily(new URLSearchParams(''));
  const m = dailyModel(a);
  assert.equal(m.state, 'ok');
  assert.equal(m.yesterday, true); assert.equal(m.name, 'Yesterday');
  assert.equal(m.next, null, 'no day after yesterday');
  assert.equal(m.prev, '2026-12-07');
  assert.equal(m.salesLabel, 'Total sales', 'a brand with other channels reads total sales');
  assert.ok(m.day.plan > 0 && m.day.spend_plan > 0 && m.day.cac > 0);
  const s = daySentence(m);
  assert.match(s, /^Total sales \$9,840, over the \$9,100 forecast\. Store MER 2\.63x, at or above the 2\.50x goal on \$3,120 of ad spend\. 41 new customers at \$76\.10 each\.$/);
  const older = dailyModel(sampleDaily(new URLSearchParams('start=2026-12-01')));
  assert.equal(older.yesterday, false); assert.equal(older.name, 'Tuesday'); assert.equal(older.next, '2026-12-02');
  const oldest = dailyModel({ ...a, date: a.oldest });
  assert.equal(oldest.prev, null, 'no day before the oldest');
  assert.equal(m.whole(255.69), '$256', 'table money is whole dollars so a phone column never wraps');
  assert.equal(m.whole(1750), '$1,750');
});

await ok('no numbers, no goal, a store-only brand', () => {
  assert.equal(dailyModel({}).state, 'none');
  assert.equal(dailyModel({ date: '2026-12-08', sections: [] }).state, 'none');
  const a = sampleDaily(new URLSearchParams(''));
  const solo = dailyModel({ ...a, multi: false, scope: 'web' });
  assert.equal(solo.salesLabel, 'Online store sales');
  const ng = dailyModel({ ...a, goal_mer: null, goal_set: false });
  assert.equal(ng.goal, null); assert.equal(ng.goalSet, false);
  assert.ok(!/goal/.test(daySentence(ng)));
});

await ok('copy rules: no em or en dashes, no exclamation marks in the page', () => {
  assert.ok(!new RegExp('[' + String.fromCharCode(0x2013, 0x2014) + ']').test(src));
  assert.ok(!/'[^'\n]*![^'\n]*'/.test(src.replace(/!==?|!\(|!ok|!m\.|!d\.|!s\.|!rows|!isV7|!b\b|!day|!date|!secs|!DAY_RE|!synced|!r\.|!hero|!hit/g, '')));
});

done('dailytab');
