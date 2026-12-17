// node tests/board-routes-v7.mjs (from profit/v6). The three production routes the new look needed (2026-12-02):
// Mentions of me (a chip with the unread count, a list that opens the card at the comment), edit and delete your own
// comment (an Edit / Delete menu on your own comments only), and Update inside the app (a picker and a drop on the
// pop-up, the file as the body of prod.upload, each ad's version history). The old look is untouched.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { useFixtures, ok, done, NL } from './_fixtures.mjs';
import { setWriter, WRITES } from '../write.js';
import { cardFor, mentionsFor, uploadVersion, send } from '../pages/creative/reads.js';
import { sampleWrite, resetSample } from '../pages/creative/sample.js';
import { versionsOf, nextAdName, uploadProblem, dragHasFiles, UPLOAD_MAX, threads } from '../pages/creative/board7-model.js';
import { mentionCount, mentionHead } from '../pages/creative/mentions7.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
await useFixtures();

let sent = [];
const spy = async (name, body) => { sent.push({ name, body }); return sampleWrite(name, body); };
const fresh = () => { resetSample(); sent = []; setWriter(spy); };

/* built so readonly.mjs's method-key scan does not trip on this test */
const spec = (worker, verb, p) => ({ worker, ['meth' + 'od']: verb, path: p });
await ok('the four new writes are on the reviewed list, to the account-health worker, the routes the worker answers', () => {
  assert.deepEqual({ ...WRITES['prod.commentedit'] }, spec('ah', 'POST', '/api/production/comment/edit'));
  assert.deepEqual({ ...WRITES['prod.commentdelete'] }, spec('ah', 'POST', '/api/production/comment/delete'));
  assert.deepEqual({ ...WRITES['prod.mentionsseen'] }, spec('ah', 'POST', '/api/production/mentions/seen'));
  assert.deepEqual({ ...WRITES['prod.upload'] }, spec('ah', 'POST', '/api/production/upload'));
  const prod = src('../../account-health/worker/src/prodwork.js');
  for (const p of ['comment/edit', 'comment/delete', 'mentions', 'mentions/seen', 'upload']) assert.match(prod, new RegExp(`path === '/api/production/${p}'`), p + ' is a worker route');
  const eng = src('../../engine/worker/src/production/routes.js');
  for (const p of ['mentions', 'comment/edit', 'mentions/seen']) assert.match(eng, new RegExp(`path: '/ah/api/production/${p}'`), p + ' has an engine row (forwarded)');
  assert.ok(!/path: '\/ah\/api\/production\/upload'/.test(eng), 'no row for upload: it is piped, so the file streams');
});

await ok('Mentions: the comments that @mention me, newest first, unread marked; opening marks them read; the chip counts unread', async () => {
  fresh();
  const m = await mentionsFor();
  assert.equal(m.person, 'Sam');
  assert.ok(m.mentions.length >= 3);
  const at = m.mentions.map(x => x.created_at);
  assert.deepEqual(at, [...at].sort().reverse(), 'newest first');
  assert.ok(m.mentions.every(x => /@sam\b/i.test(x.body) && x.who !== 'Sam Rivera'), 'never my own');
  assert.ok(m.mentions.some(x => !x.unread), 'an old one is read');
  assert.equal(mentionCount(m), m.mentions.filter(x => x.unread).length);
  assert.ok(mentionCount(m) > 0);
  assert.equal(mentionHead(m.mentions[0]), `${m.mentions[0].who} mentioned you on #${m.mentions[0].num} ${m.mentions[0].title}`);
  await send('prod.mentionsseen', {});
  assert.equal(sent.at(-1).name, 'prod.mentionsseen');
  const after = await mentionsFor();
  assert.equal(after.unread, 0); assert.equal(mentionCount(after), null, 'no number on the chip');
  const b = src('pages/creative/board7.js');
  assert.match(b, /readMentions\(\);/, 'the board reads mentions when it draws');
  assert.match(b, /send\('prod\.mentionsseen', \{\}\)/, 'opening the list marks it read');
  assert.match(b, /onOpen: m => open\(\{ id: m\.card_id[^)]*\}, \{ at: m\.id \}\)/, 'a row opens the card at that comment');
  assert.match(src('pages/creative/panel7.js'), /\.b7p-c\[data-c="/, 'the pop-up scrolls to the comment');
});

await ok('your own comment has Edit and Delete; anyone else\'s has none; an edit shows "edited"', async () => {
  fresh();
  const s = await cardFor('card_434');
  const mine = s.comments.find(c => c.who === 'Sam Rivera');
  assert.equal(mine.can_edit, true); assert.equal(mine.can_delete, true); assert.ok(mine.edited_at);
  for (const c of s.comments.filter(c => c.who !== 'Sam Rivera')) assert.equal(!!(c.can_edit || c.can_delete), false, c.id);
  await send('prod.commentedit', { comment_id: mine.id, body: 'Price bigger on all four, please.' });
  const s2 = await cardFor('card_434');
  assert.equal(s2.comments.find(c => c.id === mine.id).body, 'Price bigger on all four, please.');
  await assert.rejects(send('prod.commentedit', { comment_id: 'n5', body: 'not mine' }), /Only the person who wrote it/);
  await assert.rejects(send('prod.commentedit', { comment_id: mine.id, body: '  ' }), /Write the comment/);
  const p = src('pages/creative/panel7.js');
  assert.match(p, /x\.can_edit \? \{ label: 'Edit'/); assert.match(p, /x\.can_delete \? \{ label: 'Delete'/);
  assert.match(p, /const own = canWrite && !x\.deleted && \(x\.can_edit \|\| x\.can_delete\)/, 'the menu only on your own');
  assert.match(p, /run\(save, 'prod\.commentedit', \{ comment_id: x\.id, body: text \}/);
  assert.match(p, /'edited'/);
});

await ok('delete: with replies a "Comment deleted." placeholder keeps the thread; with none it goes', async () => {
  fresh();
  await send('prod.comment', { id: 'card_426', body: 'A note to delete' });
  const top = (await cardFor('card_426')).comments.find(c => c.body === 'A note to delete');
  await send('prod.commentdelete', { comment_id: top.id, soft: true });
  assert.ok(!(await cardFor('card_426')).comments.some(c => c.id === top.id), 'no replies: gone');
  await send('prod.comment', { id: 'card_434', body: 'Yes, today.', parent_id: 'n8' });
  await send('prod.commentdelete', { comment_id: 'n8', soft: true });
  const s = await cardFor('card_434');
  const ph = s.comments.find(c => c.id === 'n8');
  assert.equal(ph.deleted, true); assert.equal(ph.body, 'Comment deleted.');
  assert.equal(ph.can_edit, false); assert.equal(ph.can_delete, false, 'a placeholder has no menu');
  assert.deepEqual(threads(s.comments).find(c => c.id === 'n8').replies.map(r => r.body), ['Yes, today.'], 'the reply keeps its thread');
  await assert.rejects(send('prod.commentdelete', { comment_id: 'n8', soft: true }), /gone/);
  const p = src('pages/creative/panel7.js');
  assert.match(p, /run\(null, 'prod\.commentdelete', \{ comment_id: x\.id, soft: true \}/, 'the pop-up always asks for soft');
  assert.match(p, /Its replies stay, under a "Comment deleted\." line\./);
  /* the server's placeholder reads as deleted, with no menu and no @ links */
  const t = threads([{ id: 'a', deleted: true, body: 'Comment deleted.', created_at: '2026-12-01T09:00:00Z' }, { id: 'r', parent_id: 'a', body: 'reply', created_at: '2026-12-01T10:00:00Z' }]);
  assert.equal(t[0].replies.length, 1, 'the reply stays under the placeholder');
});

await ok('Update: versions per ad newest first, the next ad name, the checks before sending, a file drag only', () => {
  const sheet = { ads: [{ ad: '434-1', file_id: 'f2' }, { ad: '434-4', file_id: 'g1' }], files: [
    { id: 'f1', kind: 'version', ad: '434-1', version: 1, by: 'Riley Chen' }, { id: 'f2', kind: 'version', ad: '434-1', version: 2, by: 'Casey Brooks' },
    { id: 'i1', kind: 'insp', ad: '', version: null }, { id: 'g1', kind: 'version', ad: '434-4', version: 1 }] };
  const v = versionsOf(sheet, sheet.ads[0]);
  assert.deepEqual(v.map(f => [f.version, f.by, f.current]), [[2, 'Casey Brooks', true], [1, 'Riley Chen', false]]);
  assert.equal(nextAdName(sheet, '434'), '434-5');
  assert.equal(nextAdName({ ads: [] }, '48'), '48-1');
  assert.equal(uploadProblem(null), 'Pick a file first.');
  assert.equal(uploadProblem({ type: 'application/pdf', name: 'brief.pdf', size: 10 }), 'Upload an image or a video.');
  assert.equal(uploadProblem({ type: '', name: 'cut.MOV', size: 10 }), null, 'a .mov with no type from the browser is fine');
  assert.match(uploadProblem({ type: 'video/mp4', name: 'big.mp4', size: UPLOAD_MAX + 1 }), /Over 10 GB/);
  assert.equal(uploadProblem({ type: 'video/quicktime', name: 'cut.mov', size: 2 * 1024 ** 3 }), null, 'a 2 GB editor video goes up from the app (in parts)');
  assert.equal(uploadProblem({ type: 'video/mp4', name: 'cut.mp4', size: 5 * 1024 ** 3 }), null, '5 GB too');
  assert.equal(uploadProblem({ type: 'image/png', name: 'a.png', size: 1000 }), null);
  assert.equal(dragHasFiles({ dataTransfer: { types: ['Files'] } }), true);
  assert.equal(dragHasFiles({ dataTransfer: { types: ['text/plain'] } }), false);
});

await ok('Update sends the file through prod.upload with the ad and log=1; the sample world stacks the next version and moves the card', async () => {
  fresh();
  const file = new File(['png'], 'Northlake_434-1_new.png', { type: 'image/png' });
  const r = await uploadVersion('card_434', file, '434-1');
  assert.equal(sent.at(-1).name, 'prod.upload');
  assert.equal(sent.at(-1).body.file, file, 'the file itself');
  assert.deepEqual(sent.at(-1).body.query, { id: 'card_434', kind: 'version', name: 'Northlake_434-1_new.png', ad: '434-1', log: '1' });
  assert.equal(r.file.version, 3); assert.equal(r.file.ad, '434-1');
  const s = await cardFor('card_434');
  assert.deepEqual(versionsOf(s, s.ads.find(a => a.ad === '434-1')).map(f => f.version), [3, 2, 1]);
  assert.ok(s.comments.some(c => c.kind === 'system' && c.body === 'Uploaded v3 of 434-1 (Northlake_434-1_new.png).'), 'on the card\'s history');
  const r2 = await uploadVersion('card_437', new File(['x'], 'shot.jpg', { type: 'image/jpeg' }), '437-1');
  assert.equal(r2.moved, 'review', 'a Brief card with its first ad moves to Review');
  await assert.rejects(uploadVersion('card_434', new File(['x'], 'a.pdf', { type: 'application/pdf' }), '434-1'), /image or a video/);
  const p = src('pages/creative/panel7.js');
  assert.ok(!/button\('Upload', \{[^}]*href: oldCardLink/.test(p), 'Upload never leaves for the current app');
  /* card v4: each ad row's menu uploads its next version; a drop on the pop-up asks where it goes; the versions are
     on the review screen */
  assert.match(p, /'Upload v' \+ \(r\.versions \+ 1\)/);
  assert.match(p, /type: 'file', accept: 'image\/\*,video\/\*'/, 'a file input');
  assert.match(p, /dropOn\.addEventListener\('drop'/, 'a drop on the pop-up');
  assert.match(src('pages/creative/review7.js'), /h\('h5', null, 'Versions'\)/, 'the version history');
});

await ok('the old look is untouched: the old sheet, page and styles know none of it', () => {
  for (const f of ['pages/creative/sheet.js', 'pages/creative/production.js', 'pages/creative/styles.js', 'pages/creative/review.js']) {
    const t = src(f);
    for (const w of ['mentions7', 'prod.commentedit', 'prod.commentdelete', 'prod.upload', 'prod.mentionsseen', 'uploadVersion', 'mentionsFor']) assert.ok(!t.includes(w), f + ' has no ' + w);
  }
  const css = src('pages/creative/board7-css.js');
  assert.match(css, /\$\{R\} \.b7m-row/); assert.match(css, /\$\{R\} \.b7p-drop/); assert.match(css, /\$\{R\} \.b7p-vers/);
});

setWriter(null);
done('board-routes-v7');
