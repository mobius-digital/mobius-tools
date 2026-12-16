// node tests/board-v7.mjs (from profit/v6). Creative > Production in the new look (board7.js, panel7.js,
// board7-model.js): the Board / List / Calendar switch, a move that shows at once and goes back on a refusal, the New
// card form's checks and the two writes it sends, the detail panel's fields, and that the old look is untouched.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { useFixtures, ok, done, NL } from './_fixtures.mjs';
import { setWriter, WRITES } from '../write.js';
import { isV7, lookFrom } from '../look.js';
import { boardFor, send, cardFor } from '../pages/creative/reads.js';
import { sampleWrite, resetSample } from '../pages/creative/sample.js';
import { briefLines } from '../pages/creative/model.js';
import { VIEWS, viewFrom, canDrop, moveChoices, moveWithRollback, listGroups, monthGrid, shiftMonth, dateOf, dueChip,
  checkNewCard, newCardWrites, briefHtml, FORMATS, panelFields, cardLinks, mentionAt, mentionText, threads, briefShown, canDragWith } from '../pages/creative/board7-model.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
await useFixtures();

let sent = [];
const spy = async (name, body) => { sent.push({ name, body: JSON.parse(JSON.stringify(body)) }); return sampleWrite(name, body); };
const fresh = () => { resetSample(); sent = []; setWriter(spy); };
const cards = async () => (await boardFor(NL, { fresh: true })).data.cards;

await ok('views: Board, List, Calendar and My tasks in one switch; anything else draws the Board; the pick is saved per person', () => {
  assert.deepEqual(VIEWS.map(v => v.id), ['board', 'list', 'calendar', 'mine']);
  assert.deepEqual(VIEWS.map(v => v.label), ['Board', 'List', 'Calendar', 'My tasks']);
  for (const v of ['board', 'list', 'calendar', 'mine']) assert.equal(viewFrom(v), v);
  for (const v of [null, undefined, '', 'gantt', 'Board']) assert.equal(viewFrom(v), 'board');
  const b = src('pages/creative/board7.js');
  assert.match(b, /saveSetting\(VIEW_KEY/, 'the view is saved through data.js settings');
  assert.match(b, /st\.view === 'list'\) drawList/);
  assert.match(b, /st\.view === 'calendar'\) drawCalendar/);
});

await ok('List groups every card under its column (Scheduled with Ready), sorted by due date', async () => {
  fresh();
  const g = listGroups(await cards());
  assert.deepEqual(g.map(x => x.id), ['brief', 'making', 'review', 'ready', 'live']);
  assert.ok(g.find(x => x.id === 'ready').cards.some(c => c.board === 'scheduled'), 'Scheduled sits in Ready');
  assert.ok(!g.some(x => x.cards.some(c => c.board === 'off')), 'Off is not drawn');
  for (const x of g) { const d = x.cards.map(c => c.due || '9'); assert.deepEqual(d, [...d].sort(), x.id + ' sorted by due'); }
});

await ok('Calendar places cards by due date or by launch date, weeks start Monday, undated cards go to the tray', async () => {
  fresh();
  const all = await cards();
  const month = all.find(c => c.due).due.slice(0, 7);
  const g = monthGrid(month, all, 'due');
  assert.ok(g.weeks.length >= 4 && g.weeks.length <= 6);
  assert.ok(g.weeks.every(w => w.length === 7));
  assert.equal(new Date(g.weeks[0][0].date + 'T12:00:00Z').getUTCDay(), 1, 'Monday first');
  const placed = g.weeks.flat().flatMap(d => d.cards.map(c => [c.id, d.date]));
  for (const [id, date] of placed) assert.equal(all.find(c => c.id === id).due, date);
  assert.ok(g.undated.every(c => !c.due));
  const live = all.find(c => c.board === 'live' && c.since);
  assert.equal(dateOf(live, 'launch'), live.since.slice(0, 10), 'a live card sits on the day it went live');
  const sched = all.find(c => c.board === 'scheduled');
  assert.equal(dateOf(sched, 'launch'), sched.launch_on);
  assert.equal(shiftMonth('2026-12', 1), '2027-01');
  assert.equal(shiftMonth('2026-01', -1), '2025-12');
});

await ok('move: shows in the new column at once, sends prod.move { id, to } and keeps it there', async () => {
  fresh();
  const list = await cards();
  const draws = [];
  const r = await moveWithRollback({ cards: list, id: 'card_437', to: 'making', send, redraw: () => draws.push(list.find(c => c.id === 'card_437').board) });
  assert.equal(r.ok, true);
  assert.deepEqual(draws, ['making', 'making'], 'the first draw already shows the new column');
  assert.deepEqual(sent, [{ name: 'prod.move', body: { id: 'card_437', to: 'making' } }]);
  assert.equal((await cards()).find(c => c.id === 'card_437').board, 'making', 'the server kept it');
  assert.equal(WRITES['prod.move'].path, '/api/production/move', 'the same route the current app uses');
});

await ok('move: a refusal puts the card back where it was, with the server\'s words', async () => {
  fresh();
  const list = await cards();
  const before = list.find(c => c.id === 'card_434');
  const was = { board: before.board, needs: before.needs_client };
  const draws = [];
  setWriter(async () => { throw Object.assign(new Error('Pick a column.'), { status: 400 }); });
  const r = await moveWithRollback({ cards: list, id: 'card_434', to: 'brief', send, redraw: () => draws.push(before.board) });
  assert.equal(r.ok, false);
  assert.equal(r.error, 'Pick a column.');
  assert.deepEqual(draws, ['brief', was.board], 'shown moved, then drawn back');
  assert.equal(before.board, was.board);
  assert.equal(before.needs_client, was.needs);
  /* a 200 answer with { error } is a refusal too */
  setWriter(async () => ({ error: 'No such card.' }));
  const r2 = await moveWithRollback({ cards: list, id: 'card_434', to: 'making', send });
  assert.equal(r2.ok, false); assert.equal(r2.error, 'No such card.'); assert.equal(before.board, was.board);
});

await ok('move: Live, Scheduled and the column it is in are refused before any write', async () => {
  fresh();
  const list = await cards();
  const c = list.find(x => x.id === 'card_424');
  assert.equal(canDrop(c, 'live'), false);
  assert.equal(canDrop(c, 'scheduled'), false);
  assert.equal(canDrop(c, 'ready'), false);
  assert.equal(canDrop(c, 'review'), true);
  const r = await moveWithRollback({ cards: list, id: 'card_424', to: 'live', send });
  assert.equal(r.ok, false); assert.match(r.error, /follow Meta/);
  assert.deepEqual(sent, [], 'nothing sent');
  const m = moveChoices(c);
  assert.deepEqual(m.map(x => x.id), ['brief', 'making', 'review', 'ready']);
  assert.equal(m.find(x => x.id === 'ready').here, true);
  assert.equal(m.find(x => x.id === 'ready').ok, false);
});

await ok('New card: the form names what is wrong, field by field', () => {
  const r = checkNewCard({ title: '  ', act: '', format: 'Poster', due: '12/03/2026', owner: 'x'.repeat(41) });
  assert.equal(r.ok, false);
  assert.deepEqual(Object.keys(r.errors).sort(), ['act', 'due', 'format', 'owner', 'title']);
  assert.equal(r.errors.title, 'Name the card.');
  assert.equal(r.errors.act, 'Pick the brand.');
  assert.equal(checkNewCard({ title: 'x'.repeat(301), act: NL, format: 'Static' }).errors.title, 'Keep the name under 300 characters.');
  assert.deepEqual(FORMATS, ['Static', 'Video', 'UGC', 'Carousel'], 'the worker\'s FORMATS');
  for (const f of FORMATS) assert.equal(checkNewCard({ title: 'A', act: NL, format: f }).ok, true, f);
  assert.equal(checkNewCard({ title: 'A', act: NL, format: 'Static', due: '2026-12-09', owner: 'Sam Rivera', brief: 'Offer: x' }).ok, true);
});

await ok('New card: prod.create { act, text, owner, due } then prod.save { id, brief: { v: 2, html, format, sizes } }; the card lands in Brief', async () => {
  fresh();
  const f = { title: '  Holiday gift guide stills ', act: NL, format: 'Video', owner: 'Riley Chen', due: '2026-12-09', brief: 'Idea: The belt as the gift\nOffer: Free wrap <b>today</b>\nMust show: the buckle' };
  assert.equal(checkNewCard(f).ok, true);
  const w = newCardWrites(f);
  assert.deepEqual(w.create, { act: NL, text: 'Holiday gift guide stills', owner: 'Riley Chen', due: '2026-12-09' });
  const made = await send('prod.create', w.create);
  assert.ok(made.id && made.num);
  const body = w.save(made.id);
  assert.deepEqual(Object.keys(body).sort(), ['brief', 'id']);
  assert.deepEqual(Object.keys(body.brief).sort(), ['format', 'html', 'sizes', 'v']);
  assert.equal(body.brief.v, 2); assert.equal(body.brief.format, 'Video');
  assert.ok(!/<b>/.test(body.brief.html), 'typed html is escaped');
  assert.deepEqual(briefLines(body.brief.html).map(l => l.label), ['Idea', 'Offer', 'Must show'], 'the brief reads back as its parts');
  await send('prod.save', body);
  assert.deepEqual(sent.map(s => s.name), ['prod.create', 'prod.save']);
  assert.equal(WRITES['prod.create'].path, '/api/production/brief');
  assert.equal(WRITES['prod.save'].path, '/api/production/save');
  const c = (await cards()).find(x => x.id === made.id);
  assert.equal(c.board, 'brief'); assert.equal(c.title, 'Holiday gift guide stills'); assert.equal(c.assignee, 'Riley Chen'); assert.equal(c.due, '2026-12-09'); assert.equal(c.format, 'Video');
  /* the worker refuses an empty name the same way */
  await assert.rejects(send('prod.create', { act: NL, text: ' ' }), /Name the brief/);
  assert.equal(briefHtml(''), '');
});

await ok('detail panel: status, owner, due, goes live, brand and type, each with the write that changes it', async () => {
  fresh();
  const list = await cards();
  const card = list.find(c => c.id === 'card_434');
  const sheet = await cardFor('card_434');
  const f = panelFields(sheet, card, { brandName: 'Northlake Golf' });
  assert.deepEqual(f.map(x => x.key), ['status', 'owner', 'due', 'launch', 'brand', 'format']);
  const by = Object.fromEntries(f.map(x => [x.key, x]));
  assert.equal(by.status.value, 'In review'); assert.equal(by.status.edit, 'move');
  assert.equal(by.owner.value, 'Casey Brooks'); assert.equal(by.owner.edit, 'owner');
  assert.equal(by.due.value, card.due); assert.equal(by.launch.value, card.launch_on);
  assert.equal(by.brand.value, 'Northlake Golf'); assert.equal(by.brand.edit, null);
  assert.equal(by.format.value, 'Static'); assert.equal(by.format.edit, 'format');
  const live = panelFields(null, list.find(c => c.board === 'live'));
  assert.equal(live[0].edit, null, 'a live card is not moved by hand');
  assert.deepEqual(cardLinks({ card: { asana_url: 'https://app.asana.com/0/1/2', brief_url: 'javascript:alert(1)', share: { url: 'https://x.example/r' } } }).map(l => l.label), ['Asana task', 'Client review link'], 'only real web links');
  /* the panel's writes are all on the reviewed list */
  const p = src('pages/creative/panel7.js');
  for (const n of [...p.matchAll(/'(prod\.[a-z]+)'/g)].map(m => m[1])) assert.ok(n in WRITES, n);
  assert.match(p, /check, update/, 'Upload sits next to Review in the action strip');
  /* a field write through the sample world */
  await send('prod.field', { id: 'card_434', due: '2026-12-20' });
  assert.equal((await cards()).find(c => c.id === 'card_434').due, '2026-12-20');
});

await ok('comments: @ at the caret opens the picker; a pick writes the first name, the one the worker DMs', () => {
  assert.deepEqual(mentionAt('Can you look @ri', 16), { start: 13, q: 'ri' });
  assert.deepEqual(mentionAt('@', 1), { start: 0, q: '' });
  assert.equal(mentionAt('mail sam@example.com', 20), null, 'an email is not a mention');
  assert.equal(mentionAt('done @Sam ', 10), null, 'a finished mention closes the picker');
  assert.equal(mentionText('Riley Chen'), '@Riley');
  assert.equal(mentionText('Cole'), '@Cole');
});

await ok('the due chip: late is red, today is amber, Ready shows the launch day, Live shows when', () => {
  const t = '2026-12-02';
  assert.deepEqual(dueChip({ board: 'making', due: '2026-11-30', late: true }, t), { tone: 'bad', text: 'Nov 30' });
  assert.deepEqual(dueChip({ board: 'making', due: t }, t), { tone: 'warn', text: 'Today' });
  assert.deepEqual(dueChip({ board: 'making', due: '2026-12-03' }, t), { tone: 'quiet', text: 'Tomorrow' });
  assert.deepEqual(dueChip({ board: 'ready', due: '2026-12-01', launch_on: '2026-12-04' }, t), { tone: 'quiet', text: 'Dec 4', label: 'Goes live Dec 4' });
  assert.deepEqual(dueChip({ board: 'live', since: '2026-11-29' }, t), { tone: 'done', text: 'Live Nov 29' });
  assert.equal(dueChip({ board: 'brief' }, t), null);
});

await ok('the old look is unchanged: the new board runs only behind isV7, and every new rule sits behind data-look="v7"', async () => {
  assert.equal(lookFrom(null, 'v6'), 'v6'); assert.equal(lookFrom(null, null), 'v7', 'the new look is the default');
  const p = src('pages/creative/production.js');
  assert.match(p, /if \(isV7\(\)\) \{\s*teamBoard7\(/, 'the new board only behind isV7');
  assert.match(p, /teamBoard\(root, ctx, data\);/, 'the old board still draws otherwise');
  assert.match(p, /'New card in the current ' \+ APP_NAME/, 'the old look keeps its New card link');
  const css = (await import('../pages/creative/board7-css.js')).BOARD7_CSS;
  const rules = [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{/g)].map(m => m[1].trim()).filter(r => r && !r.startsWith('@'));
  assert.ok(rules.length > 50);
  for (const sel of rules) for (const one of sel.split(',')) assert.ok(one.trim().startsWith(':root[data-look="v7"]'), 'unscoped: ' + one.trim());
  assert.ok(!/b7/.test(src('pages/creative/styles.js')), 'the old stylesheet has no new-look rule');
  assert.ok(!/board7|panel7/.test(src('pages/creative/sheet.js')), 'the old sheet is untouched');
  assert.ok(!/board7|b7-/.test(src('v7.css')), 'v7.css is not edited');
});

await ok('the card opens as a centred pop-up (kit sheet, 820 wide), one column top to bottom (2026-12-07)', () => {
  const p = src('pages/creative/panel7.js');
  assert.match(p, /sheet\(\{ title: \[brandName \|\| card\.brand, card\.num \? '#' \+ card\.num : ''\]\.filter\(Boolean\)\.join\(' \\u00b7 '\) \|\| 'Card', body: box, width: 820/, 'sheet title is "Brand · #483"; the name is the editable heading');
  assert.ok(!/drawer\(/.test(p), 'no side drawer');
  assert.ok(!/b7p-side/.test(p), 'no side rail: comments sit on the page');
  assert.match(p, /panelOrder\(\{ canWrite \}\)\.map\(k => parts\[k\]\(\)\)/, 'the sections draw in PANEL_ORDER');
  assert.ok(!/'#' \+ \(c\.num/.test(p), 'the card number shows once, in the sheet title');
});

await ok('replies sit under their comment; Headline and Text show once', () => {
  const t = threads([
    { id: 'b', body: 'second', created_at: '2026-12-01T10:00:00Z' },
    { id: 'r2', parent_id: 'a', body: 'reply 2', created_at: '2026-12-01T12:00:00Z' },
    { id: 'a', body: 'first', created_at: '2026-12-01T09:00:00Z' },
    { id: 'r1', parent_id: 'a', body: 'reply 1', created_at: '2026-12-01T11:00:00Z' },
    { id: 'o', parent_id: 'gone', body: 'orphan', created_at: '2026-12-01T13:00:00Z' },
  ]);
  assert.deepEqual(t.map(x => x.id), ['a', 'b', 'o']);
  assert.deepEqual(t[0].replies.map(x => x.id), ['r1', 'r2']);
  const lines = [{ label: 'Idea', text: 'x' }, { label: 'Headline', text: 'h' }, { label: 'Text', text: 't' }, { label: 'Offer', text: 'o' }];
  assert.deepEqual(briefShown(lines, true).map(l => l.label), ['Idea', 'Offer'], 'with ads, Headline and Text sit with each ad');
  assert.deepEqual(briefShown(lines, false).map(l => l.label), ['Idea', 'Headline', 'Text', 'Offer'], 'with no ads the brief keeps them');
});

await ok('calendar: a drop has Undo that writes the old date back; Live cards stay put; touch screens do not drag', async () => {
  const b = src('pages/creative/board7.js');
  assert.match(b, /undo: undo \? \(\) => redate\(c, was, \{ undo: false \}\) : null/);
  assert.match(b, /const movable = dragOK && st\.calBy === 'due' && c\.board !== 'live'/);
  assert.match(b, /if \(c && c\.board !== 'live'\) redate\(c, d\.date\)/);
  assert.equal(canDragWith(true), true); assert.equal(canDragWith(false), false);
  /* the board drags with pointer events for every pointer (drag7.js); only the calendar keeps HTML drag (mouse, pen) */
  assert.match(b, /detach = write \? attachDrag\(el,/);
  assert.ok(!/class: 'b7-card'[^\n]*draggable/.test(b), 'board cards are not HTML-draggable any more');
  /* the undo is the same write with the old value */
  fresh();
  await send('prod.field', { id: 'card_431', due: '2026-12-24' });
  const was = (await cards()).find(c => c.id === 'card_431').due;
  await send('prod.field', { id: 'card_431', due: '2026-12-01' });
  await send('prod.field', { id: 'card_431', due: was });
  assert.equal((await cards()).find(c => c.id === 'card_431').due, '2026-12-24');
  assert.deepEqual(sent.map(x => x.name), ['prod.field', 'prod.field', 'prod.field']);
});

setWriter(null);
done('board-v7');
