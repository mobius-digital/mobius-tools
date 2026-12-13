// node tests/reviewpublic.mjs (from profit/v6). The card's review link (review.html + pages/review/public.js): the view
// reads ads, versions, carousels and AI pictures the way the old page did; ads only ask for an OK once the team asked;
// a picture's Change reopens it without a write; the three writes carry the token as `id` and go through write.js
// (no sign in header); a bad link, a 404 and a dead network are plain gates; the sample world answers every write in
// memory; only safe picture addresses print; the old address forwards here; no banned imports, no raw markup.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ok, done } from './_fixtures.mjs';
import { reviewView, viewerAds, loadReview, decideBody, picBody, noteBody, briefSource, safeSrc, cleanNote, shortDay, canCall,
  BAD_LINK, OFF_LINK, NET_ERROR } from '../pages/review/public.js';
import { sampleDoc, sampleWrite } from '../pages/review/sample.js';
import { ApiError } from '../data.js';
import { WRITES } from '../write.js';

const qs = s => new URLSearchParams(s);
const TOK = 'a'.repeat(32);

await ok('the sample card: ads newest version first, a carousel as one ad, pictures waiting and decided', () => {
  const v = reviewView(sampleDoc());
  assert.equal(v.brand, 'Northlake Golf'); assert.equal(v.num, '212'); assert.equal(v.launch, 'Dec 18');
  assert.equal(v.call, true, 'needs_client ad: the team asked for the OK');
  assert.deepEqual(v.ads.map(a => [a.label, a.status, a.text]), [
    ['Ad 212-1', 'review', 'Waiting for you'], ['Ad 212-2', 'approved', 'Approved'],
    ['Ad 212-3', 'review', 'Waiting for you'], ['Ad 212-4', 'changes', 'Changes asked']]);
  assert.equal(v.ads[0].versions, 2, 'two versions of 212-1');
  assert.equal(v.ads[0].topId, sampleDoc().files.filter(f => f.ad === '212-1').sort((a, b) => b.version - a.version)[0].id, 'the tile shows the newest');
  assert.equal(v.ads[2].cards, 3, 'a carousel is one ad with its cards');
  assert.deepEqual(v.counts, { approved: 1, changes: 1, review: 2 });
  assert.deepEqual(v.pics.map(p => [p.scene, p.open, p.text]), [['On the cart', true, 'Waiting for you'], ['Under the tree', true, 'Waiting for you'], ['Flat lay', false, 'Approved']]);
  assert.equal(v.picsDone, 1); assert.equal(v.picWait, true);
  assert.match(v.pics[2].decided, /^Approved by Jordan, Dec 12/);
});

await ok('no ad call open: every ad is for notes only; a Change reopens a picture with no write; final stays final', () => {
  const d = sampleDoc(); d.card.needs_client = ''; d.card.client_sent_at = null;
  const v = reviewView(d);
  assert.equal(v.call, false);
  assert.ok(v.ads.every(a => a.text === 'For your notes' && a.tone === 'quiet'));
  assert.equal(canCall({ client_sent_at: '2026-12-12 10:00:00' }), true);
  const r = reviewView(sampleDoc(), { reopened: new Set(['p3']) });
  assert.equal(r.pics[2].open, true, 'reopened: buttons again');
  const f = sampleDoc(); f.pics[2].status = 'final';
  assert.equal(reviewView(f).pics[2].canChange, false, 'a final picture cannot be changed from the link');
});

await ok('notes: links come out of a decided line; dates read as month and day', () => {
  assert.equal(cleanNote('Approved in Slack: https://example.slack.com/archives/C1/p2?thread_ts=3'), 'Approved in Slack');
  assert.equal(cleanNote('Make the zip <https://example.com/a> smaller'), 'Make the zip smaller');
  assert.equal(shortDay('2026-12-18'), 'Dec 18');
  assert.equal(shortDay('2026-12-10 18:00:00'), 'Dec 10');
  assert.equal(shortDay(''), '');
});

await ok('only safe picture addresses print; the brief loses its empty placeholders', () => {
  assert.equal(safeSrc('javascript:alert(1)'), null);
  assert.equal(safeSrc('http://example.com/a.png'), null);
  assert.equal(safeSrc('https://example.com/a.png'), 'https://example.com/a.png');
  assert.ok(safeSrc('data:image/png;base64,AAAA'));
  assert.equal(safeSrc('data:text/html,<b>x</b>'), null);
  const d = sampleDoc(); d.files[0].thumb = 'javascript:alert(1)'; d.files[0].url = 'javascript:alert(1)';
  assert.ok(reviewView(d).ads.every(a => a.img === null || /^(https:|data:image\/)/.test(a.img)));
  assert.equal(briefSource('<p>One</p><p><br></p><p>Hook: <span data-ph>type here</span></p>'), '<p>One</p><p>Hook: </p>');
});

await ok('the viewer gets each ad with its versions, a carousel with its cards in order', () => {
  const ads = viewerAds(sampleDoc());
  assert.deepEqual(ads.map(a => [a.label, a.files.length, !!a.carousel]), [['Ad 212-1', 2, false], ['Ad 212-2', 1, false], ['Ad 212-3, carousel', 3, true], ['Ad 212-4', 1, false]]);
});

await ok('the three writes: the token rides as id into the path, nothing signs in', () => {
  for (const n of ['review.note', 'review.decide', 'review.pic']) {
    const w = WRITES[n];
    assert.ok(w, n + ' is a write'); assert.equal(w.worker, 'ah'); assert.equal(w.method, 'POST');
    assert.equal(w.path, '/api/review/:id/' + n.split('.')[1]);
  }
  assert.deepEqual(decideBody(TOK, 'Jordan', 'f1', { ok: true }), { id: TOK, name: 'Jordan', file_id: 'f1', ok: true, reset: false, body: '' });
  assert.deepEqual(decideBody(TOK, 'Jordan', 'f1', { reset: true }), { id: TOK, name: 'Jordan', file_id: 'f1', ok: false, reset: true, body: '' });
  assert.deepEqual(picBody(TOK, 'Jordan', 'p1', 'fix', 'Smaller zip'), { id: TOK, name: 'Jordan', pic_id: 'p1', verdict: 'fix', note: 'Smaller zip' });
  assert.deepEqual(noteBody(TOK, 'Jordan', 'f1', 'Hi', null, null), { id: TOK, name: 'Jordan', file_id: 'f1', body: 'Hi', shape: null, at: null });
  assert.equal(noteBody(TOK, 'J', 'f1', 'Re', null, null, 'c9').parent_id, 'c9');
});

await ok('the read: one public route on account health; bad link, 404 words and network are plain gates', async () => {
  let asked;
  const got = await loadReview(qs('t=' + TOK), { reader: async (p, o) => { asked = [p, o.worker]; return { card: {}, ads: [] }; } });
  assert.deepEqual(asked, ['/api/review/' + TOK, 'ah']);
  assert.equal(got.tok, TOK);
  assert.equal((await loadReview(qs('t=nope'))).gate.text, BAD_LINK);
  assert.equal((await loadReview(qs(''))).gate.text, BAD_LINK);
  const fail = e => loadReview(qs('t=' + TOK), { reader: async () => { throw e; } });
  assert.equal((await fail(new ApiError('This review link was turned off. Ask the team for a new one.', 404))).gate.text, 'This review link was turned off. Ask the team for a new one.');
  assert.equal((await fail(new ApiError('HTTP 404', 404))).gate.text, OFF_LINK);
  assert.equal((await fail(new Error('offline'))).gate.text, NET_ERROR);
  const s = await loadReview(qs('sample=1'));
  assert.equal(s.sample, true); assert.equal(s.doc.card.num, '212');
});

await ok('the sample world answers every write in memory, the way the worker does', async () => {
  const d = sampleDoc(), w = sampleWrite(d);
  const ad = d.ads.find(a => a.status === 'review');
  await w('review.decide', decideBody('sample', 'Sam', ad.file_id, { ok: true }));
  assert.equal(d.ads.find(a => a.ad === ad.ad).status, 'approved');
  await w('review.decide', decideBody('sample', 'Sam', ad.file_id, { reset: true }));
  assert.equal(d.ads.find(a => a.ad === ad.ad).status, 'review');
  await w('review.pic', picBody('sample', 'Sam', 'p1', 'shoot'));
  assert.equal(d.pics.find(p => p.id === 'p1').status, 'shoot');
  const n = d.comments.length;
  await w('review.note', noteBody('sample', 'Sam', ad.file_id, 'Bigger logo', null, null));
  assert.equal(d.comments.length, n + 1);
});

await ok('the old address forwards here keeping the token; new share links point here', () => {
  const old = fs.readFileSync(new URL('../../review.html', import.meta.url), 'utf8');
  assert.match(old, /location\.replace\('v6\/review\.html' \+ location\.search \+ location\.hash\)/);
  const pw = fs.readFileSync(new URL('../../../account-health/worker/src/prodwork.js', import.meta.url), 'utf8');
  const all = pw.split('review.html?t=').length - 1, here = pw.split('}v6/review.html?t=').length - 1;
  assert.ok(all >= 2, 'the card share link and the Share button');
  assert.equal(here, all, 'no share link points at the old page');
});

await ok('public.js and review.html import none of the banned modules and set no raw markup', () => {
  const BANNED = ['router.js', 'shell.js', 'kit/blocks.js', 'session.js'];
  for (const f of ['../pages/review/public.js', '../pages/review/sample.js', '../review.html']) {
    const src = fs.readFileSync(new URL(f, import.meta.url), 'utf8');
    const imports = [...src.matchAll(/import\s[^;]*?from\s+'([^']+)'/g)].map(m => m[1]);
    for (const b of BANNED) assert.ok(!imports.some(i => i.endsWith('/' + b) || i === './' + b), `${f} imports ${b}`);
    assert.ok(!/innerHTML|outerHTML|insertAdjacentHTML|document\.write/.test(src), f + ' sets no raw markup');
  }
});

done('reviewpublic');
