// node tests/meetings.mjs (from profit/v6). Meetings: the step order follows the server's list, the op shapes the
// worker accepts, two people typing at once keep both people's lines, the Finish preview, what a client call draws,
// every write through write.js names on the list, Finish always sends v6: true, sample mode sends nothing.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { useFixtures, ok, done, NL } from './_fixtures.mjs';
import { steps, stepAt, textOp, rowOp, removeOp, brandPath, topPath, boxKey, applyLocal, mergeRemote, finishPreview, clientBand, cleanLine, clientLines,
  dueBy, taskCounts, boardColumns, queueAdd, afterSend, newRid, runOp, openStep, movedPast, clockFrom, spentAfter, BRAND_TEXT, BRAND_LIST, TOP_TEXT, TOP_LIST,
  clockState, clockDefault, CLOCK_MINUTES, pager, pastList, typedLines, keepBody, minutes } from '../pages/meetings/model.js';
import { openCall, pollCall, reportFor, tasksFor, boardFor, scopeLabel, historyFor, recordingsFor } from '../pages/meetings/reads.js';
import { CSS } from '../pages/meetings/styles.js';
import { sampleWrite, SAMPLE_BRANDS } from '../pages/meetings/sample.js';
import { write, setWriter, WRITES } from '../write.js';
import { session } from '../session.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = f => fs.readFileSync(path.join(ROOT, 'pages', 'meetings', f), 'utf8');
const BRANDS = [{ act_id: 'brand_b', name: 'Beta Socks', strat: 'Jordan' }, { act_id: 'brand_a', name: 'Alpha & Co', strat: 'Avery' }];

await ok('the steps follow the server order: Scoreboard, each brand, Agency, Finish', () => {
  const s = steps('team', BRANDS);
  assert.deepEqual(s.map(x => x.id), ['scoreboard', 'beta-socks', 'alpha-and-co', 'agency', 'finish']);
  assert.deepEqual(s.map(x => x.kind), ['score', 'brand', 'brand', 'agency', 'finish']);
  assert.equal(s[1].act, 'brand_b'); assert.equal(s[1].strat, 'Jordan');
  assert.equal(stepAt(s, 'alpha-and-co').act, 'brand_a');
  assert.equal(stepAt(s, 'nope').id, 'scoreboard', 'an unknown step opens the first');
});
await ok('a client call is its one brand, then Finish: no Scoreboard, no Agency, no other brand', () => {
  const s = steps('client', BRANDS, 'brand_a');
  assert.deepEqual(s.map(x => x.id), ['alpha-and-co', 'finish']);
});
await ok('op builders make the exact shapes PUT /api/calls/state accepts', () => {
  assert.deepEqual(textOp(brandPath('brand_a', 'client'), 'Line one\nLine two'), { path: ['brands', 'brand_a', 'client'], set: 'Line one\nLine two' });
  assert.deepEqual(rowOp(brandPath('brand_a', 'jobs'), { rid: 'r1', text: '  Raise it ' + String.fromCharCode(0x2014) + ' when MER holds ', owner: 'Avery', due: '2026-12-03', on: true }),
    { path: ['brands', 'brand_a', 'jobs'], upsert: { rid: 'r1', text: 'Raise it, when MER holds', owner: 'Avery', due: '2026-12-03', on: true } });
  assert.deepEqual(rowOp(topPath('agency'), { rid: 'r2', owner: 'Sam' }), { path: ['agency'], upsert: { rid: 'r2', owner: 'Sam' } }, 'only the fields given');
  assert.deepEqual(removeOp(topPath('promised'), 'r3'), { path: ['promised'], remove: 'r3' });
  assert.match(newRid(), /^[A-Za-z0-9_-]{1,40}$/);
  /* the boxes are the worker's list */
  assert.deepEqual([...BRAND_TEXT, ...BRAND_LIST, ...TOP_TEXT, ...TOP_LIST], ['client', 'plan', 'read', 'jobs', 'asks', 'theme', 'news', 'agency', 'promised', 'asks']);
  const ah = fs.readFileSync(path.join(ROOT, '..', '..', 'account-health', 'worker', 'src', 'callscreen.js'), 'utf8');
  assert.match(ah, /BRAND_TEXT = \['client', 'plan', 'read'\], BRAND_LIST = \['jobs', 'asks'\]/);
  assert.match(ah, /TOP_TEXT = \['theme', 'news'\], TOP_LIST = \['agency', 'promised', 'asks'\]/);
});
await ok('applyLocal sets, adds, edits and removes rows; the state passed in is not changed', () => {
  const s0 = {};
  let s = applyLocal(s0, [rowOp(brandPath('brand_a', 'jobs'), { rid: 'r1', text: 'one' }), rowOp(brandPath('brand_a', 'jobs'), { rid: 'r2', text: 'two' }), textOp(topPath('theme'), 'Cyber week')]);
  assert.deepEqual(s0, {});
  assert.deepEqual(s.brands.brand_a.jobs.map(x => x.text), ['one', 'two']);
  s = applyLocal(s, [rowOp(brandPath('brand_a', 'jobs'), { rid: 'r1', owner: 'Avery' }), removeOp(brandPath('brand_a', 'jobs'), 'r2')]);
  assert.deepEqual(s.brands.brand_a.jobs, [{ text: 'one', rid: 'r1', owner: 'Avery' }]);
  assert.equal(s.theme, 'Cyber week');
});
await ok('mergeRemote never overwrites a dirty box and takes remote words for a clean one', () => {
  const local = { brands: { brand_a: { client: 'mine, still typing', plan: 'old plan', jobs: [{ rid: 'r1', text: 'my new row' }] } } };
  const remote = { brands: { brand_a: { client: 'theirs', plan: 'their plan', jobs: [{ rid: 'r9', text: 'their row' }] }, brand_b: { asks: [{ rid: 'k1', text: 'photos' }] } } };
  const m = mergeRemote(local, remote, new Set([boxKey(brandPath('brand_a', 'client')), boxKey(brandPath('brand_a', 'jobs'), 'r1')]));
  assert.equal(m.brands.brand_a.client, 'mine, still typing', 'a dirty text box keeps this tab\'s words');
  assert.equal(m.brands.brand_a.plan, 'their plan', 'a clean box takes the remote words');
  assert.deepEqual(m.brands.brand_a.jobs.map(x => x.rid).sort(), ['r1', 'r9'], 'a dirty row is kept beside the remote rows');
  assert.equal(m.brands.brand_b.asks[0].text, 'photos', 'another brand comes in');
  const removed = mergeRemote({ agency: [] }, { agency: [{ rid: 'g1', text: 'x' }] }, new Set([boxKey(topPath('agency'), 'g1')]));
  assert.deepEqual(removed.agency, [], 'a row removed here and not saved yet stays removed');
});

/* two laptops through a fake server with the worker's compare and swap: both people's lines survive */
await ok('two people at once: person 1 types a task on X, person 2 types Tell the client on X and a task on Y; both screens end with all three', async () => {
  const server = { state: {}, rev: 0 };
  const save = async (ops, rev) => { await new Promise(r => setTimeout(r, Math.random() * 5)); server.state = applyLocal(server.state, ops); server.rev++; return { ok: true, rev: server.rev, state: JSON.parse(JSON.stringify(server.state)) }; };
  setWriter(async (name, body) => { assert.equal(name, 'calls.state'); return save(body.ops); });
  const tab = () => ({ state: {}, pending: [], rev: 0 });
  const t1 = tab(), t2 = tab();
  const type = async (t, ops) => {
    t.state = applyLocal(t.state, ops); t.pending = queueAdd(t.pending, ops);
    const sent = t.pending.slice();
    const r = await write('calls.state', { id: 'monday:2026-11-30', ops: sent });
    t.pending = t.pending.slice(sent.length); t.rev = r.rev;
    t.state = mergeRemote(t.state, applyLocal(r.state, t.pending), new Set());
  };
  const poll = t => { t.state = mergeRemote(t.state, JSON.parse(JSON.stringify(server.state)), new Set()); t.rev = server.rev; };
  await Promise.all([
    type(t1, [rowOp(brandPath('brand_x', 'jobs'), { rid: 'p1', text: 'Avery new hooks on X', owner: '', due: '', on: true })]),
    type(t2, [textOp(brandPath('brand_x', 'client'), 'New ads go live Thursday.')]),
    type(t2, [rowOp(brandPath('brand_y', 'jobs'), { rid: 'p2', text: 'Jordan feed check on Y', on: true })]),
  ]);
  poll(t1); poll(t2);
  for (const t of [t1, t2]) {
    assert.equal(t.state.brands.brand_x.jobs[0].text, 'Avery new hooks on X');
    assert.equal(t.state.brands.brand_x.client, 'New ads go live Thursday.');
    assert.equal(t.state.brands.brand_y.jobs[0].text, 'Jordan feed check on Y');
  }
  setWriter(null);
});
await ok('a slow save and new typing meanwhile: every op typed during the flight is kept and sent next (M1)', async () => {
  const server = { state: {} };
  let release;
  setWriter((name, body) => new Promise(res => { release = () => { server.state = applyLocal(server.state, body.ops); res({ ok: true, rev: 1, state: JSON.parse(JSON.stringify(server.state)) }); }; }));
  const C = { pending: [] };
  const box = brandPath('brand_x', 'client'), jobs = brandPath('brand_x', 'jobs');
  C.pending = queueAdd(C.pending, [textOp(box, 'v1')]);
  /* the save goes out with v1 and hangs */
  const sent = C.pending.slice();
  const flight = write('calls.state', { id: 'c', ops: sent });
  /* meanwhile: Enter on a task, then the text box debounce fires again with more words */
  C.pending = queueAdd(C.pending, [rowOp(jobs, { rid: 't1', text: 'New task typed during the save' })]);
  C.pending = queueAdd(C.pending, [textOp(box, 'v1 and more')]);
  release(); await flight;
  C.pending = afterSend(C.pending, sent);
  assert.deepEqual(C.pending.map(o => (o.upsert ? 'row ' + o.upsert.text : 'set ' + o.set)), ['row New task typed during the save', 'set v1 and more']);
  /* the next save sends them and the server ends with every word */
  const next = C.pending.slice();
  const f2 = write('calls.state', { id: 'c', ops: next }); release(); await f2;
  C.pending = afterSend(C.pending, next);
  assert.deepEqual(C.pending, []);
  assert.equal(server.state.brands.brand_x.client, 'v1 and more');
  assert.equal(server.state.brands.brand_x.jobs[0].text, 'New task typed during the save');
  /* text only: v1 in the air, v2 replaces it in the queue; v2 is still sent after */
  let q = queueAdd([], [textOp(box, 'v1')]); const s1 = q.slice();
  q = queueAdd(q, [textOp(box, 'v2')]);
  assert.deepEqual(afterSend(q, s1).map(o => o.set), ['v2']);
  setWriter(null);
});
await ok('the page removes sent ops by identity, never by count', () => {
  const m = src('meeting.js');
  assert.ok(!m.includes('C.pending.slice(ops.length)'), 'no removal by count');
  assert.ok(m.includes('afterSend(C.pending, ops)'), 'removal by identity');
});
await ok('a newer set on the same box replaces the older one in the queue; list ops keep their order', () => {
  let q = queueAdd([], [textOp(topPath('theme'), 'a'), rowOp(topPath('agency'), { rid: 'g1', text: 'x' })]);
  q = queueAdd(q, [textOp(topPath('theme'), 'ab'), removeOp(topPath('agency'), 'g1')]);
  assert.deepEqual(q.map(o => ('set' in o ? 'set:' + o.set : o.upsert ? 'up' : 'rm')), ['up', 'set:ab', 'rm']);
});
await ok('the Finish preview counts what the worker will make', () => {
  const st = { brands: {
    brand_a: { jobs: [{ rid: '1', text: 'one' }, { rid: '2', text: 'two', on: false }, { rid: '3', text: '  ' }], asks: [{ rid: 'k', text: 'Send photos' }], client: 'Line one\n\nLine two', plan: 'private', read: 'private' },
    brand_b: { plan: 'only a plan', read: 'only notes' } },
    agency: [{ rid: 'g', text: 'Calendar' }] };
  const pv = finishPreview(st, 'team', BRANDS);
  assert.deepEqual(pv.rows.map(r => [r.act, r.tasks, r.asks, r.client]), [['brand_a', 1, 1, 2]], 'a plan or notes alone make nothing');
  assert.equal(pv.rows[0].text, '1 task, 1 client ask, This week lines');
  assert.deepEqual(pv.agency, { tasks: 1, text: '1 task' });
  assert.equal(pv.nothing, false);
  assert.equal(finishPreview({}, 'team', BRANDS).nothing, true);
  const cp = finishPreview({ promised: [{ rid: 'p', text: 'Mockups by Friday' }], asks: [{ rid: 'k', text: 'Logo files' }], news: 'New store' }, 'client', BRANDS, 'brand_a');
  assert.deepEqual(cp.rows.map(r => [r.name, r.tasks, r.asks]), [['Alpha & Co', 1, 1]]);
});
await ok('a client call draws news and the two lists only: no tasks, owners, plan or team notes', () => {
  const st = { news: 'We open a store', asks: [{ rid: 'k', text: 'Logo files', owner: 'Avery' }], promised: [{ rid: 'p', text: 'Mockups', owner: 'Riley', due: '2026-12-04' }],
    brands: { brand_a: { jobs: [{ rid: 'j', text: 'internal task', owner: 'Avery' }], plan: 'private plan', read: 'team notes' } }, agency: [{ rid: 'g', text: 'agency' }], theme: 'x' };
  const c = clientBand(st);
  assert.deepEqual(Object.keys(c).sort(), ['asks', 'news', 'promised']);
  const text = JSON.stringify(c);
  for (const bad of ['owner', 'internal task', 'private plan', 'team notes', 'agency', 'Avery', 'Riley', 'due']) assert.ok(!text.includes(bad), bad);
  /* the page's client band only builds the client boxes */
  const m = src('meeting.js');
  const band = m.slice(m.indexOf('function band('), m.indexOf('/* ---------- steps')).split(String.fromCharCode(13)).join('');
  const from = band.indexOf('if (isClient) {');
  const clientPart = band.slice(from, band.indexOf(String.fromCharCode(10) + '    }', from));
  assert.match(clientPart, /topPath\('news'\)/); assert.match(clientPart, /topPath\('promised'\)/);
  assert.doesNotMatch(clientPart, /'jobs'|'plan'|'read'|BOXES\.read/);
});
await ok('typed lines: tidied, the client box is one line per row, five at most', () => {
  assert.equal(cleanLine('  - Raise   it ' + String.fromCharCode(0x2013) + ' now\n'), 'Raise it, now');
  assert.deepEqual(clientLines('a\n\n b \nc\nd\ne\nf'), ['a', 'b', 'c', 'd', 'e']);
});
await ok('tasks due by today, counts per brand with late ones, Production by column', () => {
  const items = [{ id: 1, act_id: 'a', due: '2026-11-28', text: 'x' }, { id: 2, act_id: 'a', due: '2026-12-09', text: 'y' }, { id: 3, act_id: 'b', due: '', text: 'z' }, { id: 4, act_id: '', due: '2026-11-30', text: 'w' }];
  assert.deepEqual(dueBy(items, '2026-11-30').map(t => t.id), [1, 4]);
  assert.deepEqual(taskCounts(items, '2026-11-30'), { a: { open: 2, late: 1 }, b: { open: 1, late: 0 }, '': { open: 1, late: 0 } });
  assert.deepEqual(boardColumns([{ board: 'review' }, { board: 'live' }, { board: 'brief' }]).map(c => [c.id, c.cards.length]), [['brief', 1], ['making', 0], ['review', 1], ['ready', 0]]);
});

/* writes: only through write.js, only names on the list, Finish always v6 */
await ok('every write on the Meetings page goes through write() with a name on the list; no fetch or method', () => {
  const files = fs.readdirSync(path.join(ROOT, 'pages', 'meetings')).filter(f => f.endsWith('.js'));
  const names = new Set();
  for (const f of files) {
    const s = src(f);
    assert.ok(!s.includes('fetch' + '('), f + ' opens no network');
    assert.ok(!/\bmethod\s*:/.test(s), f + ' sends no method');
    for (const m of s.matchAll(/\bwrite\('([a-z.]+)'/g)) names.add(m[1]);
  }
  assert.ok(names.size >= 5);
  for (const n of names) assert.ok(Object.prototype.hasOwnProperty.call(WRITES, n), n + ' is on the list');
  assert.deepEqual([...names].filter(n => !['calls.state', 'calls.parse', 'calls.finish', 'calls.reopen', 'actions.done', 'report.generate', 'meetings.pull', 'meetings.keep'].includes(n)), [], 'only the Meetings writes');
});
await ok('Finish always sends v6: true, and the page never posts a recap', () => {
  const m = src('meeting.js');
  const calls = [...m.matchAll(/write\('calls\.finish', \{([^}]*)\}\)/g)].map(x => x[1]);
  assert.ok(calls.length >= 1);
  for (const c of calls) assert.match(c, /v6: true/);
  assert.doesNotMatch(m, /recap/);
});
await ok('the reads are GET through data.js: the call opens fresh, never from a saved copy', () => {
  const r = src('reads.js');
  assert.match(r, /\/api\/calls\/open\?' \+ q, \{ worker: 'ah', fresh: true, maxAge: 0 \}/);
  assert.match(r, /\/api\/calls\/open\?id=' \+ enc\(id\), \{ worker: 'ah', fresh: true, maxAge: 0 \}/);
});

/* the sample world */
await useFixtures();
await ok('sample mode: the call opens, typing and Finish change only this tab, nothing is sent', async () => {
  let net = 0;
  globalThis.fetch = async () => { net++; throw new Error('no network'); };
  const o = await openCall('monday', null, '2030-03-04');
  assert.equal(o.call.id, 'monday:2030-03-04');
  assert.deepEqual(o.brands.map(b => b.act_id), SAMPLE_BRANDS.map(b => b.act_id));
  setWriter(sampleWrite);
  const r = await write('calls.state', { id: o.call.id, ops: [rowOp(brandPath(NL, 'jobs'), { rid: 'x1', text: 'Sample task' }), textOp(brandPath(NL, 'client'), 'Sample line')] });
  assert.ok(r.ok && r.sample && r.rev === o.call.rev + 1);
  const again = await pollCall(o.call.id);
  assert.equal(again.call.state.brands[NL].client, 'Sample line');
  const fin = await write('calls.finish', { id: o.call.id, v6: true });
  assert.ok(fin.ok && fin.result.brands.some(b => b.brand_id === NL));
  await assert.rejects(write('calls.state', { id: o.call.id, ops: [textOp(topPath('theme'), 'x')] }), e => e.status === 400);
  await write('calls.reopen', { id: o.call.id });
  assert.equal((await pollCall(o.call.id)).call.status, 'live');
  setWriter(null);
  /* with no writer set, sample mode answers ok and sends nothing */
  assert.deepEqual(await write('calls.finish', { id: o.call.id, v6: true }), { ok: true, sample: true });
  assert.equal(net, 0);
  globalThis.fetch = async () => { throw new Error('no network in tests'); };
});
await ok('sample mode: the brand step reads the weekly report as it will be sent, tasks and Production', async () => {
  const b = session().brands.find(x => x.id === NL);
  const r = await reportFor(b, '2026-11-30');
  assert.deepEqual([r.p.from, r.p.to], ['2026-11-23', '2026-11-29']);
  assert.equal(r.read, 'ok');
  assert.ok(r.frozen.store.value > 0 && r.frozen.spend.value > 0);
  assert.equal(r.scope, 'Online store only', 'the sample report is frozen as online store only, and the meeting says so');
  assert.equal(r.state.text, 'Read drafted', 'the state chip is the Reports one');
  assert.ok((await tasksFor(NL, '2026-11-30')).items.length >= 1);
  assert.ok((await boardFor(NL)).cards.length >= 2);
});
await ok('the store sales label follows the report scope', () => {
  assert.equal(scopeLabel(null, { store_scope: 'web' }), 'Online store only');
  assert.equal(scopeLabel({ scope: 'web' }, {}), 'Online store only');
  assert.equal(scopeLabel(null, { store_scope: 'all' }), 'All channels');
  assert.equal(scopeLabel(null, {}), 'All channels');
});

/* ---------- B4: Past meetings, the clock, the phone ---------- */
await ok('Past list: finished team and client calls and recordings, newest first; a call\'s own recording is not listed twice', () => {
  const calls = [
    { id: 'monday:2026-11-23', kind: 'monday', date: '2026-11-23', title: 'Monday call 2026-11-23', status: 'finished', finished_by: 'sam@example.com', finished_at: '2026-11-23T15:42:00Z', meeting_id: 'm2' },
    { id: 'monday:2026-11-30', kind: 'monday', date: '2026-11-30', title: 'Monday call 2026-11-30', status: 'live' },
    { id: 'client:brand_a:2026-11-26', kind: 'client', act_id: 'brand_a', date: '2026-11-26', title: 'Alpha client call', status: 'finished', finished_at: '2026-11-26T18:00:00Z' },
    { id: 'kick:1', kind: 'kickoff', date: '2026-11-29', status: 'finished' },
  ];
  const meetings = [{ id: 'm1', title: 'Creative review', date: '2026-11-28', at: '2026-11-28T17:00:00Z', duration: 1800, with: ['Dana'] }, { id: 'm2', title: 'Monday call', date: '2026-11-23' }];
  const rows = pastList(calls, meetings);
  assert.deepEqual(rows.map(r => [r.type, r.id]), [['recording', 'm1'], ['call', 'client:brand_a:2026-11-26'], ['call', 'monday:2026-11-23']]);
  assert.ok(rows.filter(r => r.type === 'call').every(r => r.open), 'a call opens');
  assert.equal(rows[0].open, false, 'a recording has no read only call to open');
  assert.deepEqual(pastList([], []), []);
  /* history is the last 30 calls of any kind or state: a recording made by a call now reopened (live), or a live_ row
     a call screen wrote, is still the call, never a second row */
  const again = pastList([{ id: 'monday:2026-11-30', kind: 'monday', status: 'live', meeting_id: 'm9' }, { id: 'kick:2', kind: 'kickoff', status: 'finished', meeting_id: 'm8' }],
    [{ id: 'm9', title: 'x', date: '2026-11-30' }, { id: 'm8', title: 'y', date: '2026-11-30' }, { id: 'live_abc', title: 'z', date: '2026-11-30' }, { id: 'm7', title: 'kept', date: '2026-11-29' }]);
  assert.deepEqual(again.map(r => r.id), ['m7']);
});
await ok('a recording\'s length is Fireflies minutes, not seconds', () => {
  assert.equal(minutes(31), '31 min');
  assert.equal(minutes(44.6), '45 min');
  assert.equal(minutes(0), ''); assert.equal(minutes(null), ''); assert.equal(minutes(-3), '');
  const s = src('past.js');
  assert.match(s, /minutes\(row\.duration\)/);
  assert.match(s, /The last 30 finished calls/);
});
await ok('Past call, read only: typed lines per brand and the agency; team notes never; a client call draws its three boxes', () => {
  const st = { brands: { brand_a: { client: 'Ads live Thursday\n\nGift guide wins', plan: 'Hold spend', read: 'TEAM ONLY NOTE', jobs: [{ rid: '1', text: 'Hooks', owner: 'Riley', due: '2026-12-03' }, { rid: '2', text: 'gone', on: false }], asks: [{ rid: '3', text: 'Photos' }] }, brand_z: { read: 'only notes' } },
    agency: [{ rid: 'g', text: 'Calendar', owner: 'Sam' }] };
  const g = typedLines(st, 'team', { brand_a: 'Alpha & Co' });
  assert.deepEqual(g.map(x => x.name), ['Alpha & Co', 'Agency'], 'a brand with only team notes is left out');
  assert.deepEqual(g[0].rows.map(r => [r.label, r.lines]), [['Tell the client this week', ['Ads live Thursday', 'Gift guide wins']], ['This week\'s plan', ['Hold spend']], ['Tasks', ['Hooks (Riley, 2026-12-03)']], ['What we need from the client', ['Photos']]]);
  assert.ok(!JSON.stringify(g).includes('TEAM ONLY NOTE'));
  const c = typedLines({ news: 'New store', asks: [{ rid: 'k', text: 'Logo files' }], promised: [{ rid: 'p', text: 'Mockups' }], brands: { brand_a: { jobs: [{ rid: 'j', text: 'internal' }] } } }, 'client');
  assert.deepEqual(c[0].rows.map(r => r.label), ['Their news', 'What we need from the client', 'What we are sending them'], 'the team\'s words on the team\'s page');
  assert.ok(!JSON.stringify(c).includes('internal'));
  assert.deepEqual(typedLines({}, 'team'), []);
  /* a brand missing from the session: never its raw id */
  const lost = typedLines({ brands: { brand_gone: { jobs: [{ rid: 'x', text: 'Something' }] } } }, 'team', {});
  assert.equal(lost[0].name, 'Another brand');
  assert.ok(!JSON.stringify(lost).includes('brand_gone'));
});
await ok('a past call head and groups fall back to the call title and the result names, never a raw id or a trailing comma', () => {
  const p = src('past.js');
  assert.match(p, /b \? 'Client call, ' \+ b\.name : call\.title \|\| 'Client call'/);
  assert.match(p, /fromResult = Object\.fromEntries\(\(\(call\.result && call\.result\.brands\) \|\| \[\]\)/);
  assert.match(p, /\{ \.\.\.fromResult, \.\.\.nameMap\(\) \}/);
  assert.doesNotMatch(p, /row\.kind !== 'client'/, '"by <who>" shows on a client call row too');
});
await ok('the past page opens a finished call through GET /api/calls/open?id= and reuses the Finish block; no Reopen there', () => {
  const p = src('past.js');
  assert.match(p, /pollCall\(id\)/);
  assert.match(p, /finishedBlock\(call, \{ client: false, brandOf \}\)/, 'the team\'s Finish block, even for a client call');
  assert.doesNotMatch(p, /finishedBlock\(call, \{ client[,:] (?!false)/);
  assert.doesNotMatch(p, /calls\.reopen|calls\.state|calls\.finish/);
  assert.match(p, /role\) === 'client'/, 'a client gets the team\'s page state');
  const m = src('meeting.js');
  assert.match(m, /export function finishedBlock/);
  assert.match(m, /finishedBlock\(C\.call, \{ client: isClient, brandOf, actions: \[reopen\] \}\)/);
});
await ok('clockState: planned minutes, elapsed fill, a tick per step, over goes warn', () => {
  const at = '2026-11-30T15:00:00.000Z', t = Date.parse(at);
  assert.deepEqual(clockState({ at: null, min: 60, steps: 4, now: t }), { running: false, min: 60, elapsed: 0, fill: 0, over: false, ticks: [0.25, 0.5, 0.75], label: '60 min planned' });
  const mid = clockState({ at, min: 60, steps: 2, now: t + 12 * 60e3 + 5e3 });
  assert.deepEqual([mid.running, mid.elapsed, mid.label, mid.over, mid.ticks], [true, 12, '12 of 60 min', false, [0.5]]);
  assert.ok(Math.abs(mid.fill - 0.2) < 0.01);
  const over = clockState({ at, min: 30, steps: 2, now: t + 34 * 60e3 });
  assert.deepEqual([over.over, over.fill, over.label], [true, 1, '34 of 30 min, 4 over']);
  assert.equal(clockState({ at, min: 7, now: t }).min, 60, 'a number off the list falls back to 60');
  assert.deepEqual(CLOCK_MINUTES, [30, 45, 60, 90]);
  assert.deepEqual([clockDefault('team'), clockDefault('client')], [60, 30]);
  assert.deepEqual(clockState({ at: 'nonsense', min: 45 }).running, false);
  /* a start left over from an earlier day: not started */
  assert.equal(clockState({ at, min: 60, now: t + 2.9 * 3600e3 }).running, true);
  const stale = clockState({ at, min: 60, now: t + 3 * 3600e3 + 1 });
  assert.deepEqual([stale.running, stale.fill, stale.label], [false, 0, '60 min planned']);
  /* hidden in Present */
  assert.match(CSS, /body\.mt-present \.mt-clock-slot \{ display: none; \}/);
  assert.match(src('meeting.js'), /const on = clockState\(\{ at: v\.at, min: v\.min \}\)\.running/, 'a stale start counts as not running for Start');
});
await ok('the clock is kept on the call (state.run.clock, 2026-12-18) and hidden on a finished call', () => {
  const m = src('meeting.js');
  assert.match(m, /save: v => saveRun\(\{ clock: v \}\)/);
  assert.match(m, /clockFrom\(runOf\(C\.state\)\.clock/);
  assert.doesNotMatch(m, /saveSetting\(/, 'nothing about the meeting is kept only in this browser any more');
  assert.match(m, /if \(finished\(\)\) \{ C\.clock = null; swap\(clockSlot\); return; \}/);
});
await ok('where the meeting is: open on the address, else the saved step; moving forward marks done, going back clears nothing', () => {
  const s = steps('team', BRANDS);
  assert.equal(openStep(s, null, {}).id, 'scoreboard');
  assert.equal(openStep(s, null, { step: s[2].id }).id, s[2].id, 'the menu link (no ?step=) opens where the meeting was');
  assert.equal(openStep(s, s[1].id, { step: s[2].id }).id, s[1].id, 'a link that names a step wins');
  assert.equal(openStep(s, 'gone', { step: 'also-gone' }).id, 'scoreboard');
  let d = movedPast([], s, 'scoreboard', s[1].id);
  assert.deepEqual(d, ['scoreboard']);
  d = movedPast(d, s, s[1].id, 'scoreboard');
  assert.deepEqual(d, ['scoreboard'], 'going back does not tick the step you left');
  d = movedPast(d, s, 'scoreboard', 'finish');
  assert.deepEqual(d, ['scoreboard'], 'a jump ahead does not tick the steps it skipped');
  assert.deepEqual(movedPast(['old-brand', 'scoreboard'], s, null, null), ['scoreboard'], 'a step no longer on the call drops off');
});
await ok('minutes are kept per step: coming back to a step adds to what it had', () => {
  const t0 = Date.parse('2026-12-18T15:00:00Z');
  let sp = spentAfter({}, 'party-patch', '2026-12-18T15:00:00Z', t0 + 4 * 60e3);
  assert.deepEqual(sp, { 'party-patch': 4 * 60e3 });
  sp = spentAfter(sp, 'party-patch', '2026-12-18T15:10:00Z', t0 + 13 * 60e3);
  assert.deepEqual(sp, { 'party-patch': 7 * 60e3 });
  assert.deepEqual(spentAfter(sp, 'scoreboard', null, t0), sp, 'no opened time: nothing added');
  assert.match(src('meeting.js'), /return at \? at - had : null;/, 'the step timer counts what the step already had');
});
await ok('the place saves like a box: one waiting patch, applied locally the way the worker merges it', () => {
  let q = queueAdd([], [runOp({ clock: { at: 'A', min: 60 } })]);
  q = queueAdd(q, [runOp({ step: 'scoreboard', step_at: 'T' })]);
  assert.equal(q.length, 1);
  assert.deepEqual(q[0].run, { clock: { at: 'A', min: 60 }, step: 'scoreboard', step_at: 'T' });
  const st = applyLocal({ run: { done: ['x'] } }, q);
  assert.deepEqual(st.run, { done: ['x'], clock: { at: 'A', min: 60 }, step: 'scoreboard', step_at: 'T' });
  assert.deepEqual(clockFrom(null, { at: 'B', min: 45 }, 'team'), { at: 'B', min: 45, held: null }, 'a clock kept in this browser before still counts');
  assert.deepEqual(clockFrom({ at: null, min: 30, held: 6e4 }, { at: 'B', min: 45 }, 'team'), { at: null, min: 30, held: 6e4 }, 'the call wins');
  assert.deepEqual(clockFrom(null, null, 'client'), { at: null, min: 30, held: null });
});
await ok('pager: "3 of 9 brands" on a brand step, the step\'s name elsewhere, Back and Next', () => {
  const s = steps('team', [...BRANDS, { act_id: 'brand_c', name: 'Gamma', strat: '' }]);
  assert.deepEqual(pager(s, 'scoreboard'), { index: 0, prev: null, next: s[1], label: 'Scoreboard' });
  const p = pager(s, 'alpha-and-co');
  assert.equal(p.label, '2 of 3 brands'); assert.equal(p.prev.id, 'beta-socks'); assert.equal(p.next.id, 'gamma');
  assert.equal(pager(s, 'finish').next, null);
  assert.equal(pager(steps('client', BRANDS, 'brand_a'), 'alpha-and-co').label, 'Alpha & Co', 'a client call has one brand, its name');
  assert.equal(pager(s, 'nope').index, 0);
});
await ok('phone styles: a 767px block, only the pill row (and the ad strip) scroll sideways, 44px targets, the band in flow, a sticky foot', () => {
  const at = CSS.indexOf('@media (max-width: 767px) {');
  assert.ok(at > 0);
  const phone = CSS.slice(at, CSS.indexOf('\n}\n', at));
  assert.match(phone, /\.mt-pills \{ overflow-x: auto;/);
  const scrollers = [...phone.matchAll(/([^{}\n]+)\{[^}]*overflow-x: auto/g)].map(x => x[1].trim());
  assert.deepEqual(scrollers, ['.mt-pills', '.mt-ads'], 'nothing else moves sideways');
  assert.match(phone, /\.mt-tw \{ overflow: visible; \}/, 'the scoreboard is two line rows, not a sideways table');
  assert.match(phone, /\.mt-sb thead \{ display: none; \}/);
  assert.ok((phone.match(/min-height: 44px/g) || []).length >= 5, '44px targets');
  assert.match(phone, /\.mt-band \{ position: static;/);
  assert.doesNotMatch(CSS, /\.mt-band[^{]*\{[^}]*position: fixed/, 'the typed band is never fixed');
  assert.match(phone, /\.mt-pager \{ position: sticky;/);
  assert.match(phone, /\.mt-tiles > :nth-child\(1\) \{ order: 0; grid-column: 1 \/ -1; \}/, 'Store sales full width');
  assert.match(phone, /\.mt-tiles > :nth-child\(3\) \{ order: 1; grid-column: 1 \/ -1; \}/, 'MER full width');
  const m = src('meeting.js');
  for (const t of ['By platform', 'What we changed', 'Last week\\\'s tasks', 'Being made']) assert.ok(m.includes("fold(") && m.includes(t), t + ' folds on a phone');
  assert.match(m, /h\('details', \{ class: 'mt-fold' \}/, 'a fold starts closed');
});
await ok('Pull tasks: meetings.pull then one meetings.keep with only the ticked items (sample writer, a spy)', async () => {
  const sent = [];
  setWriter(async (name, body) => { sent.push([name, JSON.parse(JSON.stringify(body))]); return sampleWrite(name, body); });
  const p = await write('meetings.pull', { id: 'm_s1' });
  assert.equal(p.items.length, 3);
  const body = keepBody('m_s1', p.items, new Set([0, 2]));
  const k = await write('meetings.keep', body);
  assert.deepEqual(sent.map(x => x[0]), ['meetings.pull', 'meetings.keep']);
  assert.deepEqual(sent[1][1], { id: 'm_s1', items: [
    { text: 'Cut a 15 second version of the founder video', detail: 'The first cut runs long.', owner: 'Riley', due: '', act: 'brand_northlake_golf', area: 'creative' },
    { text: 'Try the gift guide headline on the swing video', detail: '', owner: 'Casey', due: '', act: 'brand_northlake_golf', area: '' }] });
  /* the text goes back exactly as suggested (the worker matches kept tasks by text) */
  assert.equal(keepBody('x', [{ text: '  Raise it  now ' }], new Set([0])).items[0].text, '  Raise it  now ');
  assert.equal(k.made.length, 2);
  /* pulled again: only the one not kept */
  assert.deepEqual((await write('meetings.pull', { id: 'm_s1' })).items.map(x => x.text), ['Ask for the winter colors photos']);
  assert.deepEqual(keepBody('x', [{ text: 'a' }, { text: 'b' }], new Set()).items, [], 'nothing ticked, nothing kept');
  assert.equal(keepBody('x', Array.from({ length: 9 }, (_, i) => ({ text: 't' + i })), new Set([0, 1, 2, 3, 4, 5, 6])).items.length, 5, 'five at most');
  setWriter(null);
  const s = src('past.js');
  assert.equal((s.match(/write\('meetings\.keep'/g) || []).length, 1, 'one keep per press');
  assert.match(s, /write\('meetings\.keep', keepBody\(row\.id, items, ticked\)\)/);
});
await ok('sample mode: Past meetings lists the finished calls, one opens read only with its result; nothing is sent', async () => {
  let net = 0;
  globalThis.fetch = async () => { net++; throw new Error('no network'); };
  const hist = await historyFor(), rec = await recordingsFor();
  const rows = pastList(hist.calls, rec.meetings);
  const callRows = rows.filter(r => r.type === 'call');
  assert.ok(callRows.length >= 3, 'two team meetings and a client call');
  assert.ok(!rows.some(r => r.id === 'm_s2' || r.id === 'm_s4'), 'recordings a Finish made are the call');
  const one = await pollCall(callRows[0].id);
  assert.equal(one.call.status, 'finished');
  assert.ok(one.call.result && Array.isArray(one.call.result.brands));
  assert.equal(net, 0);
  globalThis.fetch = async () => { throw new Error('no network in tests'); };
});

await ok('WRITES-26: after Reopen the call takes the status the worker answers (finishing stays finishing)', async () => {
  const { reopenedStatus } = await import('../pages/meetings/meeting.js');
  assert.equal(reopenedStatus({ ok: true, status: 'finishing' }), 'finishing');
  assert.equal(reopenedStatus({ ok: true, status: 'live' }), 'live');
  assert.equal(reopenedStatus({ ok: true, sample: true }), 'live');
});

done('meetings');
