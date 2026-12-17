// node tests/prod-card-v4.mjs (from profit/v6). Production card v4 (2026-12-16): Ahsan uploaded a reference picture on
// card 483 and it became ad "483-1", which he could not take back. Cole: as clean as Asana or ClickUp.
//   refs      a reference goes up as kind insp: never an ad, never a move; a misfiled ad moves to Inspo and photos and back
//   fields    the card's own fields (priority, angle, testing, tags, watching, result, learning) through prod.field
//   rows      the ads as subtask rows: the brief's planned ads and the uploaded ones, in number order
//   review    pins and boxes in the 0 to 1 range, "N of M decided", the changes body, Resolve
//   brief     New brief: checks, the three writes, copy a past card
//   mine      My tasks: waiting on me first
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { useFixtures, ok, done, NL } from './_fixtures.mjs';
import { setWriter, WRITES } from '../write.js';
import { boardFor, cardFor, send, uploadRef, uploadVersion } from '../pages/creative/reads.js';
import { sampleWrite, resetSample, CARD483 } from '../pages/creative/sample.js';
import { metaOf, adRows, adPill, refsOf, lightboxOf, notesFor, shapeOf, decided, changesBody, myTasks, waitingOnMe, showsResult,
  checkNewBrief, newBriefWrites, formFromCard, briefFromForm, VIEWS, viewFrom, resultTone } from '../pages/creative/board7-model.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
await useFixtures();

let sent = [];
const spy = async (name, body) => { sent.push({ name, body: JSON.parse(JSON.stringify(body, (k, v) => (v instanceof Blob ? '[file]' : v))) }); return sampleWrite(name, body); };
const fresh = () => { resetSample(); sent = []; setWriter(spy); };
const cards = async () => (await boardFor(NL, { fresh: true })).data.cards;

await ok('the sample shows card 483 as the prototype seeds it: 4 ads, the idea, 3 rules, High, New concept, 5 references', async () => {
  fresh();
  const c = (await cards()).find(x => x.id === 'card_483');
  assert.equal(c.title, 'Yes, the gold wears'); assert.equal(c.board, 'review'); assert.equal(c.priority, 'High'); assert.equal(c.ads_planned, 4);
  const s = await cardFor('card_483');
  const m = metaOf(s, c);
  assert.equal(m.idea, CARD483.idea); assert.equal(m.rules.length, 3); assert.equal(m.testing, 'New concept');
  assert.match(m.angle, /^Product aware: /);
  const rows = adRows(s, c);
  assert.deepEqual(rows.map(r => r.ad), ['483-1', '483-2', '483-3', '483-4']);
  assert.equal(rows[0].head, CARD483.ads[0].head); assert.equal(rows[0].spec.sub, CARD483.ads[0].sub);
  assert.ok(rows.every(r => r.made && r.status === 'review'));
  const refs = refsOf(s, c);
  assert.equal(refs.filter(r => r.kind === 'inspo').length, 4); assert.equal(refs.filter(r => r.kind === 'photo').length, 1);
  assert.equal(lightboxOf(refs).length, 5);
});

await ok('a reference upload is kind insp: never an ad, the card never moves, the ads stay four', async () => {
  fresh();
  const file = new File(['png'], 'Played face.png', { type: 'image/png' });
  const r = await uploadRef('card_483', file, '');
  assert.equal(sent.at(-1).name, 'prod.upload');
  assert.deepEqual(sent.at(-1).body.query, { id: 'card_483', kind: 'insp', name: 'Played face.png', ad: '' });
  assert.equal(r.file.kind, 'insp'); assert.equal(r.moved, null);
  const s = await cardFor('card_483');
  assert.equal(s.ads.length, 4);
  assert.equal(refsOf(s, {}).filter(x => x.kind === 'photo').length, 2);
  const brief = await cardFor('card_437');
  await uploadRef('card_437', new File(['x'], 'inspo.jpg', { type: 'image/jpeg' }));
  assert.equal((await cards()).find(x => x.id === 'card_437').board, brief.card.board, 'a reference never moves a Brief card');
});

await ok('a misfiled ad moves to Inspo and photos with every version, and Undo puts it back (Ahsan\'s 483-1)', async () => {
  fresh();
  await uploadVersion('card_483', new File(['png'], 'oops.png', { type: 'image/png' }), '483-5');
  let s = await cardFor('card_483');
  const ad = s.ads.find(a => a.ad === '483-5');
  assert.ok(ad);
  const r = await send('prod.filekind', { file_id: ad.file_id, kind: 'insp' });
  assert.equal(r.kind, 'insp');
  s = await cardFor('card_483');
  assert.ok(!s.ads.some(a => a.ad === '483-5'), 'no longer an ad');
  assert.ok(refsOf(s, {}).some(x => x.file && x.file.id === ad.file_id), 'now a reference');
  await send('prod.filekind', { file_id: ad.file_id, kind: 'version' });
  s = await cardFor('card_483');
  assert.ok(s.ads.some(a => a.ad === '483-5'), 'Undo made it an ad again');
  assert.ok(s.comments.some(c => c.kind === 'system' && /reference, not an ad/.test(c.body)), 'on the card\'s history');
});

await ok('deleting a reference removes it; the panel waits for the Undo to pass before it sends the delete', async () => {
  fresh();
  await send('prod.filedelete', { file_id: 'p483_1' });
  const s = await cardFor('card_483');
  assert.ok(!s.files.some(f => f.id === 'p483_1'));
  const p = src('pages/creative/panel7.js');
  assert.match(p, /undo: \(\) => \{ undone = true;/, 'Undo in the toast');
  assert.match(p, /if \(undone\) return;\s*try \{ await send\('prod\.filedelete'/, 'sent only once the Undo has gone');
});

await ok('the card fields write prod.field and land on the history; Result and Learning show once Live or set', async () => {
  fresh();
  await send('prod.field', { id: 'card_483', priority: 'Low' });
  await send('prod.field', { id: 'card_483', result: 'Winner', learning: '2.9% CTR, 14 sales at $41. Lead with wear as proof.' });
  const c = (await cards()).find(x => x.id === 'card_483');
  assert.equal(c.priority, 'Low'); assert.equal(c.outcome, 'Winner');
  const s = await cardFor('card_483');
  assert.ok(s.comments.some(x => x.kind === 'system' && x.body === 'Set priority to Low.'));
  assert.ok(s.comments.some(x => x.kind === 'system' && /Called it: Winner\. Wrote the learning\./.test(x.body)));
  await assert.rejects(send('prod.field', { id: 'card_483', priority: 'Urgent' }), /Pick one/);
  assert.equal(showsResult({ board: 'review' }, { result: '', learning: '' }), false);
  assert.equal(showsResult({ board: 'live' }, {}), true);
  assert.equal(showsResult({ board: 'making' }, { result: 'Loser' }), true);
  assert.equal(resultTone('Winner'), 'good'); assert.equal(resultTone('Loser'), 'bad'); assert.equal(resultTone('Keep running'), 'quiet');
  const live = (await cards()).find(x => x.id === 'card_480');
  assert.equal(live.outcome, 'Loser'); assert.match(live.learning, /^0\.8% CTR/);
});

await ok('an ad row: planned with no file is Not made yet; open notes count on a sent-back ad', async () => {
  fresh();
  await send('prod.field', { id: 'card_483', ads: [...metaOf(await cardFor('card_483')).ads, { ad: '483-5', head: 'One more', sub: '', cta: '', vis: '', els: '', inspo: '', owner: '', due: '' }] });
  const s = await cardFor('card_483');
  const r = adRows(s, {}).find(x => x.ad === '483-5');
  assert.equal(r.made, false); assert.deepEqual(adPill(r), { tone: 'quiet', text: 'Not made yet' });
  assert.deepEqual(adPill({ status: 'changes', made: true }, 2), { tone: 'warn', text: '2 to fix' });
  assert.deepEqual(adPill({ status: 'approved', made: true }), { tone: 'good', text: 'Approved' });
});

await ok('review: a click is a pin, a drag a box, stored 0 to 1 on the file; Resolve marks it fixed; N of M decided', async () => {
  fresh();
  assert.deepEqual(shapeOf({ x: 0.5, y: 0.25 }), { tool: 'pin', color: 'coral', x: 0.5, y: 0.25 });
  assert.deepEqual(shapeOf({ x: 0.1, y: 0.2, w: 0.3, h: 0.4 }), { tool: 'box', color: 'coral', x: 0.1, y: 0.2, w: 0.3, h: 0.4 });
  assert.deepEqual(shapeOf({ x: 1.4, y: -1 }), { tool: 'pin', color: 'coral', x: 1, y: 0 });
  const r = await send('prod.comment', { id: 'card_483', body: 'Logo too small', file_id: 'f483_1_1', shape: shapeOf({ x: 0.5, y: 0.2 }) });
  await send('prod.comment', { id: 'card_483', body: 'Crop the face tighter', file_id: 'f483_1_1', shape: shapeOf({ x: 0.2, y: 0.4, w: 0.5, h: 0.3 }) });
  let s = await cardFor('card_483');
  let notes = notesFor(s, '483-1');
  assert.deepEqual(notes.map(n => n.num), [1, 2]); assert.ok(notes.every(n => n.pinned));
  assert.equal(notes[1].shape.tool, 'box');
  assert.equal(changesBody({ ad: '483-1' }, notes), 'Changes on 483-1: (1) Logo too small (2) Crop the face tighter');
  await send('prod.fixed', { comment_id: r.id });
  s = await cardFor('card_483');
  notes = notesFor(s, '483-1');
  assert.equal(notes[0].fixed, true);
  await send('prod.decide', { id: 'card_483', file_id: 'f483_2_1', ok: true, reset: false, body: '' });
  s = await cardFor('card_483');
  assert.deepEqual(decided(adRows(s, {})), { done: 1, of: 4 });
  const r7 = src('pages/creative/review7.js');
  for (const k of ["'a' || e.key === 'A'", "'c' || e.key === 'C'", "'Next to inspo'", "'Next to v'", "'Resolve'", "' decided'"]) assert.ok(r7.includes(k), k);
});

await ok('New brief: a name and one ad are needed; inspo links are links; three writes with each ad under its own heading', () => {
  const bad = checkNewBrief({ title: '', act: NL, format: 'Static', ads: [{ head: '' }] });
  assert.ok(bad.errors.title); assert.ok(bad.errors.ads);
  assert.ok(checkNewBrief({ title: 'X', act: NL, format: 'Static', ads: [{ head: 'A', inspo: 'frame.example.com' }] }).errors.ad0);
  const f = { title: 'Yes, the gold wears', act: NL, format: 'Static', product: 'Ridge 02', awareness: 'Product aware', angle: 'honest objection', testing: 'New concept', owner: 'Riley Chen', due: '2026-12-20', priority: 'High',
    idea: 'Show the wear as proof.', rules: 'Real photos\n\nNo AI', ads: [{ head: 'Yes, the gold wears.', sub: 'Every mark is a shot.', cta: 'Shop', vis: '', els: '', inspo: 'https://frame.example.com/a' }, { head: '' }] };
  assert.equal(checkNewBrief(f).ok, true);
  const w = newBriefWrites(f);
  assert.deepEqual(w.create, { act: NL, text: 'Yes, the gold wears', owner: 'Riley Chen', due: '2026-12-20' });
  const fl = w.field('card_x', '500');
  assert.deepEqual(fl.rules, ['Real photos', 'No AI']); assert.equal(fl.angle, 'Product aware: honest objection');
  assert.equal(fl.ads.length, 1); assert.equal(fl.ads[0].ad, '500-1'); assert.deepEqual(fl.tags, ['Ridge 02', 'Static']);
  const html = w.save('card_x', '500').brief.html;
  assert.match(html, /<h3>500-1<\/h3><p><strong>Headline:<\/strong> Yes, the gold wears\.<\/p><p><strong>Text:<\/strong> Every mark is a shot\.<\/p>/);
  assert.equal(briefFromForm({ ads: [] }), '');
});

await ok('New brief sends create, save and field in that order; copy a past card fills the form from it', async () => {
  fresh();
  const f = { title: 'Copy test', act: NL, format: 'Static', ads: [{ head: 'Hi' }], rules: '', idea: '' };
  const w = newBriefWrites(f);
  const made = await send('prod.create', w.create);
  await send('prod.save', w.save(made.id, made.num));
  await send('prod.field', w.field(made.id, made.num));
  assert.deepEqual(sent.map(x => x.name), ['prod.create', 'prod.save', 'prod.field']);
  const s = await cardFor(made.id);
  assert.equal(metaOf(s).ads[0].ad, made.num + '-1');
  const back = formFromCard(await cardFor('card_483'), { title: 'Yes, the gold wears', owner: 'Riley Chen' });
  assert.equal(back.title, 'Yes, the gold wears (copy)'); assert.equal(back.awareness, 'Product aware'); assert.equal(back.ads.length, 4); assert.equal(back.priority, 'High');
  assert.match(src('pages/creative/board7.js'), /openNewBrief\(/);
});

await ok('My tasks: cards waiting on me first (mine to make, or in Review that I watch), then mine with nothing waiting', async () => {
  fresh();
  assert.ok(VIEWS.some(v => v.id === 'mine' && v.label === 'My tasks')); assert.equal(viewFrom('mine'), 'mine');
  const all = await cards();
  const g = myTasks(all, 'Sam Rivera');
  assert.equal(g[0].id, 'waiting');
  assert.ok(g[0].cards.some(c => c.id === 'card_483'), 'Sam watches 483 in Review');
  assert.ok(g[0].cards.every(c => waitingOnMe(c, 'Sam Rivera')));
  assert.ok(g[1].cards.every(c => !['live', 'off'].includes(c.board)));
  assert.deepEqual(myTasks(all, ''), [{ id: 'waiting', label: 'Waiting on you', cards: [] }, { id: 'mine', label: 'Yours, nothing waiting', cards: [] }]);
});

await ok('every write the new files send is a write.js name', () => {
  for (const f of ['pages/creative/panel7.js', 'pages/creative/review7.js', 'pages/creative/newbrief7.js', 'pages/creative/board7.js'])
    for (const n of [...src(f).matchAll(/'(prod\.[a-z]+)'/g)].map(m => m[1])) assert.ok(n in WRITES, f + ' ' + n);
  for (const f of ['pages/creative/review7.js', 'pages/creative/newbrief7.js', 'pages/creative/card4-css.js']) {
    const t = src(f);
    assert.ok(!/[\u2013\u2014]/.test(t), f + ' no dashes'); assert.ok(!/[A-Za-z]!['"` ]/.test(t.replace(/!==?|!\(/g, '')), f + ' no exclamation');
  }
});

done('prod-card-v4');
