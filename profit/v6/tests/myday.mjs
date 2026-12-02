// node tests/myday.mjs (from profit/v6). My day: the head count is the bell's count for the three sample people,
// the page splits it into Needs you and Waiting across the agency with nothing lost, and every write it makes has
// the body of plan 2.4 (v5 my-day/index.js:99, :188, :263, _plan.js:32, :48). No DOM, no network.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ok, done, useFixtures } from './_fixtures.mjs';
import { loadBell, bellArgs, bellWrite, forgetWaiting } from '../bell.js';
import { countOf } from '../bell-model.js';
import { split, weekRows, tickOf, addTaskBody, planBody, planLines, OUT, mine } from '../pages/my-day/model.js';
import { resetSample, PEOPLE, samplePlans } from '../pages/my-day/sample.js';
import page, { taskBody } from '../pages/my-day/index.js';
import { session, setSession } from '../session.js';
import { setWriter, WRITES } from '../write.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
await useFixtures();
const ME = session().me;
const as = email => { forgetWaiting(); setSession({ me: { ...ME, email, role: (PEOPLE.find(p => p.email === email) || {}).role || 'team' }, asClient: false }); };
resetSample();

for (const p of PEOPLE) {
  await ok(p.name + ': the head count is countOf(bell), and Needs you plus Waiting across the agency hold every row', async () => {
    as(p.email);
    const d = await page.load({});
    const b = await loadBell(bellArgs());
    assert.equal(countOf(d.bell), countOf(b));
    const s = split(d.bell);
    assert.equal(s.mine.length + s.agency.length, countOf(d.bell));
    assert.equal(session().counts.bell, countOf(b), 'the badge count');
    assert.equal(session().counts.myDay, countOf(b), 'one count, not two');
    assert.ok(weekRows(d.bell).every(r => r.item && r.item.bucket === 'week'));
  });
}
await ok('the sample me.json carries no count of its own (one count)', () => {
  const me = JSON.parse(fs.readFileSync(path.join(ROOT, 'pages/_sample/me.json'), 'utf8'));
  assert.ok(!('bell' in me.counts) && !('myDay' in me.counts));
});
await ok('tick: a task is actions.done { id, done }; a setup line mywork.done { key, done }; a Slack ask or a card opens', () => {
  assert.deepEqual(tickOf({ source: 'task', ref: 'tk_1', link: '' }), { name: 'actions.done', body: { id: 'tk_1', done: true } });
  assert.deepEqual(tickOf({ source: 'onboard', id: 'onb:brand_x:goal' }), { name: 'mywork.done', body: { key: 'onb:brand_x:goal', done: true } });
  // WRITES-1: the worker gives every task a link (its own page), so a linked task still ticks
  assert.deepEqual(tickOf({ source: 'task', ref: 'tk_2', link: 'https://example.com/t' }), { name: 'actions.done', body: { id: 'tk_2', done: true } });
  assert.equal(tickOf({ source: 'slack', id: 'slack:C1:1', link: 'https://example.com/s' }), null);
  assert.equal(tickOf({ source: 'card', ref: 'c1', link: 'https://example.com/c' }), null);
  assert.equal(tickOf({ source: 'slack', id: 'slack:C:1' }), null);
  assert.equal(tickOf({ source: 'card', id: 'card:c:1' }), null);
});
await ok('"+ Task" takes owner and date from /api/mywork, not the session (a real /api/me has no name)', async () => {
  resetSample();
  forgetWaiting();
  /* the real /api/me answers { email, exp, master, role }: no name */
  setSession({ me: { email: 'avery@example.com', role: 'team' }, asClient: false });
  const d = await page.load({});
  const today = (await import('../pages/my-day/reads.js').then(R => R.myWork('avery@example.com'))).data.today;
  assert.equal(d.person.name, 'Avery Chen', 'the roster name from the mywork answer');
  assert.equal(d.today, today, 'the worker\'s date, not the browser\'s UTC date');
  const nl = session().brands.find(b => b.id === 'brand_northlake_golf');
  assert.deepEqual(taskBody(d, ' Send the recut brief ', nl),
    { text: 'Send the recut brief', owner: 'Avery Chen', due: today, act: 'brand_northlake_golf', kind: 'team', source: 'manual' });
  assert.deepEqual(taskBody(d, 'x', null).act, '');
});
await ok('the write bodies the page builds match plan 2.4 and go through write.js names', async () => {
  resetSample();
  as('sam@example.com');
  const sent = [];
  setWriter(async (name, body) => { sent.push({ name, body: JSON.parse(JSON.stringify(body)) }); return { ok: true }; });
  const nl = session().brands.find(b => b.id === 'brand_northlake_golf');
  const d = await page.load({});
  /* every body below is made by the page's own code from the page's own data */
  const grouped = d.bell.needs.find(r => r.items);
  const late = grouped.items.find(i => i.ref === 'tk_s1');
  await bellWrite('actions.add', taskBody(d, ' Send the recut brief ', nl));
  await bellWrite('mywork.plan', planBody('- Northlake Golf: brief batch 16\n\n* Harbor & Pine: recut'));
  await bellWrite('mywork.plan', { ...OUT });
  await bellWrite('mywork.done', tickOf({ source: 'onboard', id: 'onb:brand_x:goal' }).body);
  await bellWrite('actions.done', tickOf(late).body);
  assert.deepEqual(sent, [
    { name: 'actions.add', body: { text: 'Send the recut brief', owner: 'Sam Rivera', due: d.today, act: 'brand_northlake_golf', kind: 'team', source: 'manual' } },
    { name: 'mywork.plan', body: { text: 'Northlake Golf: brief batch 16\nHarbor & Pine: recut' } },
    { name: 'mywork.plan', body: { out: true } },
    { name: 'mywork.done', body: { key: 'onb:brand_x:goal', done: true } },
    { name: 'actions.done', body: { id: 'tk_s1', done: true } },
  ]);
  for (const s of sent) assert.ok(WRITES[s.name], s.name + ' is on the write list');
  assert.deepEqual([WRITES['actions.add'].method, WRITES['actions.add'].path], ['POST', '/api/actions']);
  assert.deepEqual([WRITES['mywork.plan'].method, WRITES['mywork.plan'].path], ['POST', '/api/mywork/plan']);
  assert.deepEqual([WRITES['mywork.done'].method, WRITES['mywork.done'].path], ['PUT', '/api/mywork/done']);
  setWriter(null);
});
await ok('in the sample world a write moves the page: an added task joins the tasks row, the plan is posted', async () => {
  resetSample();
  as('avery@example.com');
  setWriter(async () => ({ ok: true }));
  const before = countOf((await page.load({})).bell);
  await bellWrite('actions.add', taskBody(await page.load({}), 'Check the new hooks', null));
  const d = await page.load({});
  assert.equal(countOf(d.bell), before, 'one task row and the new task fold into one row');
  assert.equal(d.bell.needs.find(r => r.items).text, '2 tasks due today');
  as('sam@example.com');
  assert.equal(mine(samplePlans('sam@example.com')).state, 'none');
  await bellWrite('mywork.plan', planBody('One thing'));
  assert.equal(mine(samplePlans('sam@example.com')).state, 'plan');
  assert.deepEqual(planLines('a\n\n- b\n'), ['a', 'b']);
  setWriter(null);
});

done('myday');
process.exit(process.exitCode || 0);
