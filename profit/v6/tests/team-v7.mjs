// node tests/team-v7.mjs (from profit/v6). Agency > Team in the new look (pages/team/team7-model.js): the people x
// production cards join by name, the load bar against the full-week line, the answer line, comments waiting per
// person, and that the old look is untouched (index.js hands off only behind isV7).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { useFixtures, ok, done } from './_fixtures.mjs';
import { teamModel, taskHref, planLine, boardRows, sourceWords, OWN } from '../pages/team/reads.js';
import { sampleTeam } from '../pages/team/sample.js';
import { boardFor } from '../pages/creative/reads.js';
import { matcher, joinTeam, stateOf, answerLine, answerParts, scaleOf, loadOf, waitingGroups, cardHref, safeUrl, ACTIVE } from '../pages/team/team7-model.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
await useFixtures();
const TODAY = '2026-11-28';
const m = teamModel(sampleTeam(TODAY));
const board = (await boardFor('all')).data;

await ok('matcher: full name first, then a first name only when one person carries it', () => {
  const f = matcher(['Avery Stone', 'Sam Rivera', 'Sam Lee', 'Riley Chen']);
  assert.equal(f('Avery Stone'), 'Avery Stone');
  assert.equal(f('  avery   stone '), 'Avery Stone');
  assert.equal(f('Avery'), 'Avery Stone');
  assert.equal(f('Sam Rivera'), 'Sam Rivera');
  assert.equal(f('Sam'), null, 'two Sams: no guess');
  assert.equal(f(''), null);
  assert.equal(f('Jordan Lee'), null);
});

await ok('join: sample overlap lands on the Asana people; only active cards count; busiest first', () => {
  const j = joinTeam(m, board);
  assert.equal(j.cardsOk, true);
  const by = n => j.people.find(p => p.name === n);
  for (const n of ['Riley Chen', 'Casey Brooks', 'Sam Rivera']) assert.ok(by(n) && by(n).listed && by(n).nCards > 0, n);
  assert.ok(j.people.every(p => p.cards.every(c => ACTIVE.has(c.board))), 'no live or off cards');
  const jordan = by('Jordan Lee');
  assert.ok(jordan.cards.every(c => !['live', 'off'].includes(c.board)));
  const casey = by('Casey Brooks');
  assert.equal(casey.notes, casey.cards.reduce((t, c) => t + (c.open_notes || 0), 0));
  assert.equal(j.comments, board.cards.filter(c => ACTIVE.has(c.board)).reduce((t, c) => t + (c.open_notes || 0), 0));
  for (let i = 1; i < j.people.length; i++) assert.ok(j.people[i - 1].n >= j.people[i].n, 'busiest first');
  assert.equal(j.people[0].name, 'Casey Brooks');
  assert.equal(j.busiest, casey.key);
});

await ok('join: a card owner nobody in Asana matches still gets a row; an empty board or none still draws', () => {
  const j = joinTeam(m, { cards: [{ id: 'c1', num: '1', title: 'X', board: 'making', assignee: 'Morgan Vale', open_notes: 3 }, { id: 'c2', num: '2', title: 'Y', board: 'live', assignee: 'Morgan Vale', open_notes: 9 }] });
  const mv = j.people.find(p => p.name === 'Morgan Vale');
  assert.ok(mv && !mv.listed); assert.deepEqual(mv.undated, []);
  assert.equal(mv.nCards, 1); assert.equal(mv.notes, 3); assert.equal(mv.n, 0);
  assert.equal(mv.days.length, 7);
  const none = joinTeam(m, null);
  assert.equal(none.cardsOk, false); assert.equal(none.comments, 0);
  assert.ok(none.people.every(p => p.nCards === 0));
  const empty = joinTeam({ people: [], week: [], noOwner: [] }, { cards: [] });
  assert.deepEqual(empty.people, []); assert.equal(empty.busiest, null);
  assert.equal(answerLine({ noOwner: [] }, empty), 'Nothing is due this week.');
});

await ok('state answers who has too much: Over the line first (with its late count), then Late, then On track', () => {
  assert.deepEqual(stateOf({ n: 11, late: 3 }, 10), { tone: 'bad', text: 'Over the line, 3 late', icon: 'alert' });
  assert.equal(stateOf({ n: 10, late: 0 }, 10).text, 'Over the line');
  assert.equal(stateOf({ n: 4, late: 0, full: true }, 10).text, 'Over the line', 'Asana full flag counts');
  assert.deepEqual(stateOf({ n: 2, late: 1 }, 10), { tone: '', text: 'Late', icon: 'clock' });
  assert.deepEqual(stateOf({ n: 2, late: 0 }, 10), { tone: 'good', text: 'On track', icon: 'check' });
  const j = joinTeam(m, board);
  const casey = j.people.find(p => p.name === 'Casey Brooks');
  assert.ok(casey.n >= m.busy && casey.state.text.startsWith('Over the line'), casey.state.text);
  assert.ok(j.people.filter(p => p.n < m.busy).every(p => !p.state.text.startsWith('Over')), 'under the line never reads Over');
  assert.ok(new Set(j.people.map(p => p.state.text.split(',')[0])).size > 1, 'the column tells people apart');
});

await ok('load bar: one shared scale, the tick at the same x on every row, an over bar runs past it', () => {
  assert.equal(scaleOf([{ n: 3 }, { n: 5 }], 10), 13, 'room past the line when nobody is over');
  assert.equal(scaleOf([{ n: 3 }, { n: 20 }], 10), 20);
  assert.deepEqual(loadOf({ n: 5, late: 1 }, 10, 20), { n: 5, late: 1, share: 0.25, line: 0.5, over: false });
  const ppl = [{ n: 11 }, { n: 7 }, { n: 2 }], sc = scaleOf(ppl, 10);
  const L = ppl.map(p => loadOf(p, 10, sc));
  assert.ok(L.every(x => x.line === L[0].line), 'same tick on every row');
  assert.ok(L[0].share > L[0].line && L[0].over, 'over runs past the tick');
  assert.ok(L[1].share < L[1].line);
  const big = loadOf({ n: 400, late: 12 }, 10); assert.equal(big.share, 1); assert.equal(big.line, 0.025); assert.equal(big.over, true);
  assert.equal(loadOf({}, 10).share, 0);
});

await ok('answer line names the busiest, who else is over, late work and the no owner count', () => {
  const j = joinTeam(m, board);
  const a = answerLine(m, j, m.busy);
  const top = j.people[0];
  assert.ok(a.startsWith(`Casey is over the line: ${top.n} tasks${top.late ? `, ${top.late} late` : ''}. 3 of 5 planned today, 1 out.`), a);
  assert.equal(answerParts(m, j, m.busy)[0], `Casey is over the line: ${top.n} tasks${top.late ? `, ${top.late} late` : ''}.`, 'the lead is the over-the-line sentence');
  assert.match(answerParts(m, joinTeam({ ...m, people: m.people.filter(p => p.n < 10) }, board), 10)[0], /^Nobody is over the line\. \w+ has the most: /);
  if (j.people.slice(1).some(p => p.late && p.n < m.busy)) assert.match(a, /Riley[^.]* late work\./);
  assert.match(a, /3 tasks have no owner\.$/, 'undated work with no owner counts too');
  assert.ok(!/planned today/.test(answerLine({ ...m, checkin: null }, j, m.busy)), 'no check-in answer: no plan sentence');
  assert.ok(!a.includes(String.fromCharCode(8212)) && !a.includes('!'), 'no long dash, no exclamation mark');
});

await ok('open comments by person (behind each Production count; unowned ones in No owner): most first, only cards with notes', () => {
  const j = joinTeam(m, board);
  const g = waitingGroups(j, board);
  assert.ok(g.length > 0);
  for (let i = 1; i < g.length; i++) assert.ok(g[i - 1].notes >= g[i].notes || g[i].key === 'none');
  assert.ok(g.every(x => x.cards.length && x.cards.every(c => c.open_notes > 0)));
});

await ok('links: Production card address with the brand; Asana only over https', () => {
  assert.equal(cardHref('brand_x', 'card_1'), '#/agency/all/production/index?brand=brand_x&card=card_1');
  assert.equal(cardHref('', 'card_1'), '#/agency/all/production/index?card=card_1');
  assert.equal(safeUrl('https://app.asana.com/0/1/2'), 'https://app.asana.com/0/1/2');
  assert.equal(safeUrl('javascript:alert(1)'), null);
  assert.equal(safeUrl(null), null);
});

await ok('the old look is untouched: index.js hands off only behind isV7; the new page has no KPI tile row', () => {
  const idx = src('pages/team/index.js');
  assert.match(idx, /if \(isV7\(\)\) \{[^}]*import\('\.\/team7\.js'\)/);
  const t7 = src('pages/team/team7.js');
  assert.ok(!/l7-krow/.test(t7), 'no tile row (the plan cut it)');
  assert.ok(!/pageAsk\(/.test(t7), 'no heading that repeats the brief: the answer leads');
  assert.match(t7, /h\('b', null, lead\)/);
  assert.ok(t7.indexOf('overCard,') > 0 && t7.indexOf('overCard,') < t7.indexOf('dayCard, loadCard'), 'answer, then over the line, then Today, then Workload');
  assert.match(t7, /kind: 'noaccess'/);
  assert.ok(!/personMark|t7-av|avatar\(/.test(t7 + src('pages/team/team7-css.js')), 'no person mark: a person is a name');
  assert.ok(!/Comments waiting on each person/.test(t7), 'folded into the load list');
  assert.match(t7, /onOpen\('comments'\)/, 'the comments count opens the sheet on comments');
  assert.match(t7, /t7-nums big/, 'one large figure on the busiest row');
});

await ok('2026-12-06 audit C-24: a client\'s Asana user is never on the team; a client name on a card gets no row when the roster is whole', () => {
  const day = d => ({ [d]: [] });
  const w = { today: '2030-01-07', week: ['2030-01-07'], roster: true, people: [
    { key: 'team:ravo', name: 'Ravo', n: 1, late: 0, overdue: [], days: { '2030-01-07': [{ name: 't', brand: 'b', brand_name: 'B', due: '2030-01-07', late: false }] } },
    { key: 'team:radhesh', name: 'Radhesh', n: 0, late: 0, overdue: [], days: day('2030-01-07') },
    { key: 'client', name: 'Assigned to the client', client: true, n: 1, late: 0, overdue: [], days: { '2030-01-07': [{ name: 'c', brand: 'b', brand_name: 'B', due: '2030-01-07', late: false }] } }] };
  const tm = teamModel({ workload: w });
  assert.deepEqual(tm.people.map(p => p.name), ['Ravo', 'Radhesh'], 'teammates only, the one with nothing due still listed');
  assert.ok(tm.byBrand[0].people.some(p => p.name === 'The client'));
  assert.equal(tm.clientTasks.length, 1, 'the client bucket is listed (Off the team), not dropped'); assert.equal(tm.clientTasks[0].name, 'c');
  const j = joinTeam(tm, { cards: [{ id: 'c1', board: 'making', assignee: 'Ice and Gold' }, { id: 'c2', board: 'making', assignee: 'Ravo Smith' }] });
  assert.ok(!j.people.some(p => p.name === 'Ice and Gold')); assert.equal(j.offTeamCards, 1);
  assert.equal(j.people.find(p => p.name === 'Ravo').nCards, 1);
});

await ok('2026-12-15 own tasks: undated work counts in the load and shows under No date; words follow the source', () => {
  const casey = m.people.find(p => p.name === 'Casey Brooks'), jordan = m.people.find(p => p.name === 'Jordan Lee');
  assert.equal(jordan.undated.length, 2);
  assert.equal(jordan.n, jordan.tasks.length + jordan.undated.length, 'n counts the no-date work');
  assert.ok(jordan.undated.every(t => t.due == null && !t.late));
  assert.equal(casey.undated.length, 0);
  assert.ok(m.noOwner.some(t => t.due == null), 'No owner lists undated tasks too');
  assert.equal(m.noOwner[m.noOwner.length - 1].due, null, 'undated last');
  assert.equal(m.words.source, OWN); assert.match(m.words.name, / tasks$/);
  assert.equal(teamModel({ workload: { week: [], people: [] } }).words.source, 'asana', 'an answer without a source is the old Asana read');
  assert.equal(sourceWords('asana').tasks, 'Asana tasks');
  assert.equal(taskHref('act_9 x'), '#/agency/all/tasks/index?item=act_9%20x');
  const j = joinTeam(m, board);
  assert.ok(j.people.every(p => Array.isArray(p.undated)));
  const t7 = src('pages/team/team7.js');
  assert.ok(!/'Asana tasks'|Nothing open in Asana/.test(t7), 'no fixed Asana words; they come from sourceWords');
});

await ok('Today: every plan item with its task id, plans first, wrap-up words, tomorrow only when it can be planned', () => {
  const ci = m.checkin;
  assert.deepEqual(ci.rows.map(r => r.state), ['plan', 'plan', 'plan', 'none', 'out']);
  const riley = ci.rows.find(r => r.name === 'Riley Chen');
  assert.equal(riley.items.length, 7, 'all items, not 3');
  assert.ok(riley.items[0].id && riley.items[6].id === 'act_s900');
  assert.equal(ci.rows.find(r => r.name === 'Jordan Lee').wrap, '4 of 5 done');
  assert.deepEqual(ci.rows.find(r => r.name === 'Jordan Lee').tomorrow.map(x => x.text), ['Write the January test plan', 'Holiday campaign build']);
  assert.equal(planLine(ci), '3 of 5 planned today, 1 out');
  assert.equal(planLine({ ...ci, weekend: true }), null);
  const s = sampleTeam(TODAY);
  const no = teamModel({ ...s, plans: { ...s.plans, can_plan_tomorrow: false } });
  assert.ok(no.checkin.rows.every(r => !r.tomorrow.length), 'before 3pm tomorrow is left out');
  assert.ok(teamModel({ ...s, tomorrow: null }).checkin.rows.every(r => !r.tomorrow.length), 'a failed tomorrow read is left out');
  assert.deepEqual(boardRows({ people: [{ name: 'X', state: 'plan', items: ['a', 'b'], task_ids: ['t1'] }] })[0].items, [{ text: 'a', id: 't1' }, { text: 'b', id: null }]);
});

done('team-v7');
