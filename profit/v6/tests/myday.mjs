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
import { split, weekRows, tickOf, addTaskBody, planBody, planLines, OUT, mine, firstName, sameOwner, bucketOf, nextWorkday, weekday, planGroups, planSend, wrapBody, wrapWords, everyone, dueFor, whenOf, editBody, dropBody, newTaskBody } from '../pages/my-day/model.js';
import { actionsAll, plansFor } from '../pages/my-day/reads.js';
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

/* ---------- Tasks v2: plan from tasks, wrap up, edit, Everyone ---------- */
const T0 = '2026-12-15'; // a Tuesday
const task = (id, owner, due, extra = {}) => ({ id, owner, due, text: 'Task ' + id, act_id: '', status: 'open', ...extra });
await ok('dates: buckets run late, today, this week (to Sunday), later, no date; the next workday skips the weekend', () => {
  assert.deepEqual(['2026-12-14', T0, '2026-12-20', '2026-12-21', '', 'soon'].map(d => bucketOf(d, T0)), ['late', 'today', 'week', 'later', 'none', 'none']);
  assert.equal(nextWorkday(T0), '2026-12-16');
  assert.equal(nextWorkday('2026-12-18'), '2026-12-21', 'Friday -> Monday');
  assert.equal(nextWorkday('2026-12-19'), '2026-12-21', 'Saturday -> Monday');
  assert.equal(weekday('2026-12-16'), 'Wednesday');
  assert.equal(firstName('  Sam Rivera '), 'Sam');
  assert.ok(sameOwner('sam', 'Sam Rivera') && !sameOwner('', 'Sam') && !sameOwner('Avery', 'Sam'));
});
await ok('Plan my day: only my open tasks, grouped Late / Today / This week / Later / No date, late and today ticked', () => {
  const items = [task('a', 'Sam', '2026-12-20'), task('b', 'Sam', '2026-12-13'), task('c', 'Avery', T0), task('d', 'Sam', ''), task('e', 'Sam', T0), task('f', 'Sam', T0, { status: 'done' }), task('g', 'sam', '2027-01-04')];
  const g = planGroups(items, { me: 'Sam Rivera', today: T0 });
  assert.deepEqual(g.map(x => [x.id, x.items.map(i => i.id)]), [['late', ['b']], ['today', ['e']], ['week', ['a']], ['later', ['g']], ['none', ['d']]]);
  assert.deepEqual(g.flatMap(x => x.items).filter(i => i.checked).map(i => i.id), ['b', 'e']);
  /* changing a plan: exactly the plan's task ids are ticked */
  const again = planGroups(items, { me: 'Sam', today: T0, picked: ['a', 'd'] });
  assert.deepEqual(again.flatMap(x => x.items).filter(i => i.checked).map(i => i.id), ['a', 'd']);
});
await ok('the plan, wrap and edit bodies match the contract', () => {
  assert.deepEqual(planSend({ date: T0, tasks: ['b', 'e', 'b'], text: '- One\n\nTwo ' }), { date: T0, tasks: ['b', 'e'], text: 'One\nTwo' });
  assert.equal(planSend({ date: T0, tasks: [], text: '  ' }), null, 'nothing to post');
  assert.deepEqual(wrapBody({ date: T0, done: ['b', 'b', 'e'] }), { done: ['b', 'e'], date: T0 });
  assert.equal(wrapWords({ at: 'x', done: 4, of: 5 }), 'Wrapped up: 4 of 5 done');
  assert.equal(wrapWords(null), '');
  assert.deepEqual(editBody({ id: 7, text: ' New words ', owner: 'Avery', due: '', act: 'brand_x' }), { id: '7', text: 'New words', owner: 'Avery', due: '', act: 'brand_x' });
  assert.deepEqual(dropBody('t1'), { id: 't1', status: 'dropped' });
  assert.deepEqual(newTaskBody({ text: ' Hi ', owner: 'Riley', due: '2026-12-16', act: '' }), { text: 'Hi', owner: 'Riley', due: '2026-12-16', act: '', kind: 'team', source: 'manual' });
  const o = { today: T0, next: '2026-12-16' };
  assert.deepEqual(['today', 'next', 'pick', 'none'].map(w => dueFor(w, { ...o, picked: '2026-12-30' })), [T0, '2026-12-16', '2026-12-30', '']);
  assert.deepEqual([T0, '2026-12-16', '2026-12-30', ''].map(d => whenOf(d, o)), ['today', 'next', 'pick', 'none']);
});
await ok('Everyone: me first, then the team, then other owners, then Nobody yet; late counts; rows late, today, week, later, none', () => {
  const items = [task('1', 'Avery', ''), task('2', 'Avery', '2026-12-10'), task('3', 'Sam', T0), task('4', 'Zoe', '2026-12-17'), task('5', '', '2026-12-16'), task('6', 'Avery', T0), task('7', 'Riley', T0, { status: 'dropped' })];
  const e = everyone(items, { today: T0, team: ['Avery', 'Riley', 'Sam'], me: 'Sam Rivera' });
  assert.deepEqual(e.map(p => [p.name, p.late, p.rows.map(r => r.id)]), [['Sam', 0, ['3']], ['Avery', 1, ['2', '6', '1']], ['Zoe', 0, ['4']], ['Nobody yet', 0, ['5']]]);
});
await ok('sample world: one task store; plan from tasks, wrap up, edit, drop and add for someone else move both lists', async () => {
  resetSample();
  as('sam@example.com');
  setWriter(async () => ({ ok: true, sample: true }));
  const d = await page.load({});
  assert.ok(d.tasks && d.tasks.team.includes('Jordan') && d.tasks.brands.length, 'the /api/actions answer');
  assert.equal(d.board.can_plan_tomorrow, true);
  assert.ok(d.next && d.next.date === d.board.tomorrow, 'the next workday board is read');
  const g = planGroups(d.tasks.items, { me: d.person.name, today: d.today });
  const picked = g.flatMap(x => x.items).filter(i => i.checked).map(i => i.id);
  assert.deepEqual(picked, ['tk_s1', 'tk_s2', 'tk_s3']);
  const j = await bellWrite('mywork.plan', planSend({ date: d.today, tasks: picked, text: 'Harbor & Pine: draft the email' }));
  assert.equal(j.row.state, 'plan');
  assert.equal(j.row.task_ids.length, 4, 'three picked and one typed line, which became a task');
  assert.equal(j.row.items[3], 'Harbor & Pine: draft the email');
  const all = (await actionsAll()).data.items;
  assert.ok(all.some(a => a.id === j.row.task_ids[3] && a.owner === 'Sam' && a.due === d.today));
  const w = await bellWrite('mywork.wrap', wrapBody({ date: d.today, done: ['tk_s1'] }));
  assert.equal(wrapWords(w.row.wrap), 'Wrapped up: 1 of 4 done');
  assert.deepEqual(w.row.wrap.done_ids, ['tk_s1']);
  assert.equal(w.rolled, 3);
  const after = (await actionsAll()).data.items;
  assert.ok(!after.some(a => a.id === 'tk_s1'), 'the done task left the open list');
  assert.equal(after.find(a => a.id === 'tk_s2').due, d.board.tomorrow, 'the rest rolled to the next workday');
  await bellWrite('actions.edit', editBody({ id: 'tk_s2', text: 'Check the gift guide copy again', owner: 'Avery', due: '', act: 'brand_northlake_golf' }));
  const moved = (await actionsAll()).data.items.find(a => a.id === 'tk_s2');
  assert.deepEqual([moved.owner, moved.due, moved.text], ['Avery', '', 'Check the gift guide copy again']);
  await bellWrite('actions.edit', dropBody('tk_s3'));
  assert.ok(!(await actionsAll()).data.items.some(a => a.id === 'tk_s3'), 'a dropped task leaves every list');
  await bellWrite('actions.add', newTaskBody({ text: 'Send Riley the brief', owner: 'Riley', due: d.today, act: '' }));
  assert.ok((await actionsAll()).data.items.some(a => a.owner === 'Riley' && a.text === 'Send Riley the brief'));
  /* the next workday: a plan for it lands on its own board */
  await bellWrite('mywork.plan', planSend({ date: d.board.tomorrow, text: 'Wednesday thing' }));
  assert.equal(mine((await plansFor('sam@example.com', d.board.tomorrow)).data).state, 'plan');
  assert.equal(mine(samplePlans('sam@example.com')).state, 'plan', 'today is untouched');
  setWriter(null);
});
await ok('Done today never lists the "plan is not in" nudge, before or after the plan is posted', async () => {
  resetSample();
  as('sam@example.com');
  setWriter(async () => ({ ok: true, sample: true }));
  const nudge = r => /plan for today is not in/i.test(String(r.text));
  assert.ok(!(await page.load({})).bell.done.some(nudge));
  await bellWrite('mywork.plan', planSend({ date: (await page.load({})).today, text: 'One thing' }));
  assert.ok(!(await page.load({})).bell.done.some(nudge));
  const { bellFrom } = await import('../bell-model.js');
  const b = bellFrom({ mywork: { today: T0, items: [{ id: 'checkin:x', source: 'checkin', nudge: true, done: true, text: 'Your plan for today is not in' }] } }, { role: 'team', brands: [] });
  assert.equal(b.done.length, 0);
  setWriter(null);
});
await ok('the new writes are on the list: actions.edit and mywork.wrap', () => {
  assert.deepEqual([WRITES['actions.edit'].worker, WRITES['actions.edit'].method, WRITES['actions.edit'].path], ['ah', 'POST', '/api/actions/edit']);
  assert.deepEqual([WRITES['mywork.wrap'].worker, WRITES['mywork.wrap'].method, WRITES['mywork.wrap'].path], ['ah', 'POST', '/api/mywork/wrap']);
});

done('myday');
process.exit(process.exitCode || 0);
