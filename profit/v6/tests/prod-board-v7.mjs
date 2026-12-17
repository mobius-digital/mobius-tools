// node tests/prod-board-v7.mjs (from profit/v6). The Production board pass of 2026-12-07 (Cole: "you don't really see
// the card drag itself ... I'm trying to understand where to upload stuff ... and the hierarchy"):
//   drag     when a press becomes a drag (mouse after a few pixels, a finger after a long press), the lean, the column
//            under the pointer, edge scrolling, where the card lands (the column's own sort), what a column refuses,
//            the keyboard step, the undo
//   panel    the order top to bottom, comments apart from activity, the brief edit round trip, the upload words
//   bell     team alerts as Needs you rows that open the card; opening the card clears them
//   settings the per-brand Frame copy switch
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { useFixtures, ok, done, NL } from './_fixtures.mjs';
import { setWriter, WRITES } from '../write.js';
import { boardFor, cardFor, send, alertsFor } from '../pages/creative/reads.js';
import { sampleWrite, resetSample, markAlertSeen } from '../pages/creative/sample.js';
import { boardColumns, briefLines } from '../pages/creative/model.js';
import { DRAG, dragDecision, leanFor, columnAt, edgeSpeed, landIndex, dropFor, keyStep, undoOf, moveWithRollback,
  PANEL_ORDER, panelOrder, splitFeed, briefEdit, dropWords, briefHtml, cleanBrief, briefHasBody, BRIEF_MAX } from '../pages/creative/board7-model.js';
import { prodAlertRows } from '../bell-model.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
await useFixtures();

let sent = [];
const spy = async (name, body) => { sent.push({ name, body: JSON.parse(JSON.stringify(body)) }); return sampleWrite(name, body); };
const fresh = () => { resetSample(); sent = []; setWriter(spy); };
const cards = async () => (await boardFor(NL, { fresh: true })).data.cards;

await ok('a press becomes a drag: a mouse after a few pixels; a finger only after a still long press (a swipe still scrolls)', () => {
  assert.equal(dragDecision({ pointerType: 'mouse', dx: 2, dy: 1 }), 'wait', 'a click is not a drag');
  assert.equal(dragDecision({ pointerType: 'mouse', dx: 4, dy: 0 }), 'start');
  assert.equal(dragDecision({ pointerType: 'pen', dx: 0, dy: 6 }), 'start');
  assert.equal(dragDecision({ pointerType: 'touch', dx: 1, dy: 1, ms: 100 }), 'wait', 'held, not long enough');
  assert.equal(dragDecision({ pointerType: 'touch', dx: 2, dy: 2, ms: DRAG.holdMs }), 'start', 'held still: picked up');
  assert.equal(dragDecision({ pointerType: 'touch', dx: 0, dy: 30, ms: 80 }), 'cancel', 'moved first: it is a scroll');
  assert.ok(DRAG.holdMs >= 250 && DRAG.holdMs <= 500, 'long press in the iOS range');
  assert.ok(DRAG.settleMs <= 200, 'crisp: the settle stays under 200 ms');
});

await ok('the carried card leans into the way it moves, never past 3 degrees; still, it does not lean', () => {
  assert.equal(leanFor(0), 0);
  assert.ok(leanFor(0.3) > 0 && leanFor(-0.3) < 0);
  assert.equal(leanFor(50), DRAG.maxLean); assert.equal(leanFor(-50), -DRAG.maxLean);
  assert.ok(DRAG.maxLean <= 3);
});

await ok('the column under the pointer, and the scroll near an edge (none in the middle)', () => {
  const cols = [{ id: 'brief', left: 0, right: 200 }, { id: 'making', left: 210, right: 410 }];
  assert.equal(columnAt(cols, 100), 'brief'); assert.equal(columnAt(cols, 300), 'making');
  assert.equal(columnAt(cols, 205), null, 'the gap between columns is no column'); assert.equal(columnAt(cols, 900), null);
  assert.equal(edgeSpeed(500, 0, 1000), 0);
  assert.ok(edgeSpeed(10, 0, 1000) < 0 && edgeSpeed(990, 0, 1000) > 0);
  assert.ok(Math.abs(edgeSpeed(-40, 0, 1000)) <= DRAG.maxScroll, 'capped past the edge');
  assert.equal(edgeSpeed(5, 10, 10), 0, 'no box, no scroll');
});

await ok('the gap opens where the card will really land: the column\'s own sort, the same as boardColumns', async () => {
  fresh();
  const all = await cards();
  for (const c of all.filter(x => ['brief', 'making', 'review'].includes(x.board))) {
    for (const to of ['brief', 'making', 'review', 'ready']) {
      if (to === c.board) continue;
      const before = boardColumns(all).find(k => k.id === to).cards;
      const i = landIndex(before, c);
      const after = boardColumns(all.map(x => (x.id === c.id ? { ...x, board: to } : x))).find(k => k.id === to).cards;
      assert.equal(after.findIndex(x => x.id === c.id), i, `#${c.num} into ${to}`);
    }
  }
  assert.equal(landIndex([], { id: 'x', due: '2026-12-01' }), 0);
});

await ok('a column says why it will not take a card; its own column is no drop', () => {
  assert.deepEqual(dropFor({ id: 'a', board: 'making' }, 'review'), { ok: true, to: 'review', why: '' });
  assert.equal(dropFor({ id: 'a', board: 'making' }, 'making').ok, false);
  assert.equal(dropFor({ id: 'a', board: 'making' }, 'making').why, '', 'home says nothing');
  assert.equal(dropFor({ id: 'a', board: 'ready' }, 'live').why, 'Live follows Meta by itself');
  assert.equal(dropFor({ id: 'a', board: 'scheduled' }, 'live').why, 'Live follows Meta by itself');
  assert.equal(dropFor({ id: 'a', board: 'making' }, null).ok, false);
  assert.ok(!/[\u2013\u2014]/.test(dropFor({ board: 'live' }, 'brief').why), 'no dashes');
});

await ok('keyboard: Shift + Right / Left steps one hand column; the ends and Meta\'s columns do not move', () => {
  assert.equal(keyStep({ board: 'brief' }, 'ArrowRight'), 'making');
  assert.equal(keyStep({ board: 'review' }, 'ArrowLeft'), 'making');
  assert.equal(keyStep({ board: 'ready' }, 'ArrowRight'), null, 'Ready is the last hand column');
  assert.equal(keyStep({ board: 'brief' }, 'ArrowLeft'), null);
  assert.equal(keyStep({ board: 'live' }, 'ArrowLeft'), null);
  assert.equal(keyStep({ board: 'making' }, 'ArrowUp'), null);
  const b = src('pages/creative/board7.js');
  assert.match(b, /e\.shiftKey && \(e\.key === 'ArrowRight' \|\| e\.key === 'ArrowLeft'\)/);
  assert.match(b, /'aria-keyshortcuts': write \? 'M Shift\+ArrowLeft Shift\+ArrowRight' : null/);
});

await ok('a drop moves the card at once with Undo in the toast; Undo is the same write back; a refusal puts it back', async () => {
  fresh();
  const list = await cards();
  const c = list.find(x => x.board === 'making');
  const r = await moveWithRollback({ cards: list, id: c.id, to: 'review', send });
  assert.equal(r.ok, true); assert.equal(r.from, 'making');
  const u = undoOf(c.id, r.from);
  assert.deepEqual(u, { id: c.id, to: 'making' });
  await moveWithRollback({ cards: list, id: u.id, to: u.to, send });
  assert.equal((await cards()).find(x => x.id === c.id).board, 'making');
  assert.deepEqual(sent.map(x => [x.name, x.body.to]), [['prod.move', 'review'], ['prod.move', 'making']]);
  assert.equal(undoOf(c.id, 'live'), null, 'nothing goes back into Live by hand');
  const bad = await moveWithRollback({ cards: list, id: c.id, to: 'review', send: async () => { throw new Error('No.'); } });
  assert.equal(bad.ok, false); assert.equal(list.find(x => x.id === c.id).board, 'making', 'put back');
  const b = src('pages/creative/board7.js');
  assert.match(b, /undo: back \? \(\) => move\(back\.id, back\.to, \{ undo: false \}\) : null/);
});

await ok('the drag code: pointer events (no HTML drag on the board), 1:1 transform, a long press for a finger, reduce motion, Escape', () => {
  const d = src('pages/creative/drag7.js');
  assert.match(d, /addEventListener\('pointerdown'/);
  assert.ok(!/draggable\s*[:=]\s*['"]?true|addEventListener\('(dragover|drop)'/.test(d),'no HTML drag and drop (dragstart is only ever cancelled)');
  assert.match(d, /translate3d\(\$\{x - d\.ox - d\.r\.left\}px/, 'the copy sits under the pointer');
  assert.ok(!/transition[^;\n]*\n?[^;\n]*track\(/.test(d), 'no transition while held');
  assert.match(d, /touchmove', stopScroll, \{ passive: false \}/, 'a carried card stops the page scrolling');
  assert.match(d, /prefers-reduced-motion: reduce/);
  assert.match(d, /e\.key === 'Escape'/);
  assert.ok(!/@keyframes/.test(d));
  const css = src('pages/creative/board7-css.js');
  for (const k of ['.b7-ghost', '.b7-gap', '.b7-col.nodrop', '.b7-why', '.b7-card.pressing']) assert.ok(css.includes(k), k);
  assert.ok(!/transition:\s*all/.test(css), 'no transition: all');
});

await ok('the panel reads top to bottom: head, facts, brief, files, comments, activity; a client sees no activity', () => {
  assert.deepEqual(PANEL_ORDER, ['head', 'facts', 'brief', 'files', 'comments', 'activity']);
  assert.deepEqual(panelOrder({ canWrite: false }), ['head', 'facts', 'brief', 'files', 'comments']);
  assert.deepEqual(panelOrder({ canWrite: true }), PANEL_ORDER);
  const p = src('pages/creative/panel7.js');
  /* card v4 (2026-12-16): a drop asks where it goes; the fields read like Asana; Approve and Ask for changes live on
     the review screen (review7.js) */
  assert.match(p, /'Where does '/, 'a drop asks: an ad or a reference');
  assert.match(p, /multiple: ''/, 'several files at once');
  assert.match(p, /row\('Assignee'/);
  const r7 = src('pages/creative/review7.js');
  assert.match(r7, /btn\(r\.status === 'approved' \? 'Approved' : 'Approve'/); assert.match(r7, /'Ask for changes'/);
  for (const n of [...r7.matchAll(/'(prod\.[a-z]+)'/g)].map(m => m[1])) assert.ok(n in WRITES, n);
  for (const n of [...p.matchAll(/'(prod\.[a-z]+)'/g)].map(m => m[1])) assert.ok(n in WRITES, n);
});

await ok('comments are people talking; activity is what happened, newest first', async () => {
  fresh();
  const s = await cardFor('card_434');
  const { talk, log } = splitFeed(s.comments);
  assert.ok(talk.length && talk.every(x => x.kind !== 'system'));
  assert.ok(log.every(x => x.kind === 'system'));
  assert.equal(talk.length + log.length, s.comments.length);
  const t = log.map(x => x.created_at || '');
  assert.deepEqual(t, [...t].sort().reverse());
});

await ok('the brief is edited and saved WHOLE: links, pictures and length kept, never cut to a few lines', async () => {
  fresh();
  const s = await cardFor('card_434');
  /* a long Asana brief: 40 parts, a link and a picture */
  const long = Array.from({ length: 40 }, (_, k) => '<p><strong>Part ' + (k + 1) + ':</strong> ' + 'words '.repeat(40) + '</p>').join('')
    + '<p>Inspo: <a href="https://www.example.com/ref?a=1&amp;b=2">the reference ad</a></p><p><img src="https://cdn.example.com/brief/shot.jpg" alt="Shot"></p>';
  assert.ok(briefLines(long).length < 40, 'the old plain-line reading cut it (why the edit no longer uses it)');
  const w = briefEdit('card_434', long + '<p>Must show: the gift box</p>', s.brief);
  assert.equal(w.ok, true);
  assert.equal(w.body.brief.format, s.brief.format, 'the type is kept');
  assert.equal(w.body.brief.v, 2);
  for (let k = 1; k <= 40; k++) assert.ok(w.body.brief.html.includes('Part ' + k + ':'), 'part ' + k + ' kept');
  assert.ok(w.body.brief.html.includes('<a href="https://www.example.com/ref?a=1&amp;b=2" target="_blank" rel="noopener noreferrer">the reference ad</a>'), 'the link kept');
  assert.ok(w.body.brief.html.includes('<img src="https://cdn.example.com/brief/shot.jpg" alt="Shot" loading="lazy">'), 'the picture kept');
  assert.ok(w.body.brief.html.length > 10000, 'no 8,000 character cut');
  await send('prod.save', w.body);
  const back = (await cardFor('card_434')).brief.html;
  assert.equal(back, w.body.brief.html, 'what is saved is what comes back, whole');
  assert.equal(cleanBrief(back), back, 'a second save changes nothing');
  assert.equal(briefEdit('x', '<p> </p>').ok, false, 'an empty brief is refused, not saved');
  assert.equal(briefEdit('x', 'x'.repeat(BRIEF_MAX + 1)).ok, false, 'too big is refused, never cut');
  assert.equal(briefHasBody('<p><img src="https://a.b/c.png"></p>'), true, 'a picture alone is a brief');
  const src2 = src('pages/creative/panel7.js');
  assert.ok(src2.includes("run(save, BRIEF_WRITE, w.body, 'Brief saved.')"));
  assert.ok(src2.includes('briefEdit(id, ed.innerHTML, s.brief || {})'), 'the editor saves its whole html');
  assert.ok(!src2.includes('briefText('), 'no plain-line rebuild in the panel');
});

await ok('the brief html is cleaned: no scripts, handlers or javascript links; typed text stays text', () => {
  const dirty = '<p onclick="x()">Hi <script>alert(1)</script><b>bold</b> <a href="javascript:alert(1)">bad</a> <a href=" JaVaScRiPt:alert(1)">bad2</a> <img src=x onerror=alert(1)><img src="data:image/svg+xml;base64,PHN2Zz4="> <iframe src="https://e.com"></iframe><style>p{}</style>a < b &amp; c</p>';
  const c = cleanBrief(dirty);
  assert.ok(!/script|onclick|onerror|javascript|iframe|style|svg/i.test(c), c);
  assert.equal(c, '<p>Hi <b>bold</b> <a>bad</a> <a>bad2</a>  a &lt; b &amp; c</p>');
  assert.equal(cleanBrief('<p>2 < 3 <img src="https://a.b/x.png" alt=\'q"t\'></p>'), '<p>2 &lt; 3 <img src="https://a.b/x.png" alt="q&quot;t" loading="lazy"></p>');
  assert.ok(!/<script/i.test(cleanBrief('<scr<script>x</script>ipt>alert(1)</p>')), 'a split tag never rebuilds a script');
  assert.equal(briefHtml('<b>x</b>'), '<p>&lt;b&gt;x&lt;/b&gt;</p>', 'New card lines typed as text stay text');
});

await ok('a button press sends once: run() really disables the button while it runs; Comment ignores a double click', () => {
  const p = src('pages/creative/panel7.js');
  assert.ok(p.includes('if (btn && (btn.disabled || btn.dataset.busy)) return null;'));
  assert.ok(p.includes("btn.disabled = true; btn.dataset.busy = '1';"));
  assert.ok(p.includes('} finally {\n      if (btn) { btn.disabled = false;'), 'and gives it back after, whatever the answer');
  assert.ok(p.includes('if (post.disabled || st.posting) return;'));
});

await ok('the upload zone says where the file goes: the next version of an ad, or a new ad', () => {
  const sheet = { ads: [{ ad: '434-1' }, { ad: '434-2' }] };
  assert.equal(dropWords(sheet, '434-1', '434'), 'Goes up as the next version of 434-1');
  assert.equal(dropWords(sheet, '', '434'), 'Goes up as a new ad, 434-3');
  assert.equal(dropWords({ ads: [] }, '', '48'), 'Goes up as a new ad, 48-1');
});

await ok('team alerts: each unread one is a Needs you row that opens its card; opening the card clears it', async () => {
  fresh();
  const a = await alertsFor();
  assert.ok(a.alerts.length >= 3);
  const brands = [{ id: a.alerts[0].act_id, name: 'Northlake Golf', slug: 'northlake-golf' }];
  const rows = prodAlertRows(a, { brands });
  assert.equal(rows.length, a.unread);
  const r = rows.find(x => x.prod.kind === 'changes');
  assert.equal(r.btn.href, '#/brand/northlake-golf/creative/production?card=' + r.prod.card_id);
  assert.equal(r.urgent, true);
  assert.equal(r.text.map(t => (typeof t === 'string' ? t : t.b)).join(''), 'Casey asked for changes on #434 Holiday sale images');
  assert.equal(prodAlertRows(null).length, 0, 'no answer, no rows');
  markAlertSeen(r.prod.card_id);
  assert.equal(prodAlertRows(await alertsFor(), { brands }).length, rows.length - 1);
  assert.match(src('pages/creative/board7.js'), /if \(isSample\(\)\) \{ markAlertSeen\(c\.id\);/);
  assert.match(src('bell.js'), /isSample\(\) \? import\('\.\/pages\/creative\/reads\.js'\)\.then\(m => m\.alertsFor\(\)\)/);
});

await ok('real alerts are bell notices (prod-api.md): button kind card opens that card; no extra route is read', async () => {
  const { bellFrom } = await import('../bell-model.js');
  const notice = { id: 'n1', kind: 'tell', state: 'open', home: true, title: 'Riley gave you #437', created_at: new Date().toISOString(), button: { kind: 'card', card: 'card_437', for: 'assigned' } };
  const out = bellFrom({ notices: { bell: [notice] }, mywork: [], waiting: null }, { brands: [], now: Date.now(), built: () => true });
  const row = [...out.needs, ...out.watching].find(x => x.notice && x.notice.id === 'n1');
  assert.ok(row, 'the notice is a bell row');
  assert.equal(row.btn.label, 'Open card');
  assert.match(row.btn.href, /production.*card=card_437/);
  assert.ok(!/\/api\/production\/alerts/.test(src('pages/creative/reads.js').replace(/\/\*[\s\S]*?\*\//g, '')), 'no alerts route is called');
  assert.ok(!('prod.alertsseen' in WRITES), 'no alerts seen write: the notice is answered like any notice');
});

await ok('Brand settings: one Frame copy switch per brand, the team only, written through prod.framecopy', async () => {
  fresh();
  assert.equal(WRITES['prod.framecopy'].method, 'PUT');
  assert.equal(WRITES['prod.framecopy'].path, '/api/production/frame-copy');
  const j = await send('prod.framecopy', { act: NL, on: true });
  assert.equal(j.on, true);
  const v = src('pages/settings/v7.js');
  assert.match(v, /S\.P\.team \? frameCopyCard\(S, rec\) : null/);
  assert.match(v, /write\('prod\.framecopy', \{ act: S\.brand\.id, on: next \}\)/);
  assert.match(v, /label: 'Copy uploads to Frame\.io'/);
  assert.match(v, /rec\.frame_copy === false/, 'on unless the brand turned it off (default on)');
  assert.match(v, /read\('\/api\/production\/frame-copy'/);
});

await ok('the every-brand board says where it sits: Work / Production (Menu v2), with the picked brand\'s Files and What works', () => {
  const b = src('pages/creative/board7.js');
  assert.match(b, /'Work'\), h\('span', \{ class: 'sep'/);
  assert.match(b, /href\('files\/index'\)/); assert.match(b, /href\('creative\/what-works'\)/);
});

setWriter(null);
done('prod-board-v7');
