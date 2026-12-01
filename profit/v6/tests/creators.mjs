// node tests/creators.mjs (from profit/v6). Creators: the line shows only behind the Mobius creatorProgram switch and
// only for the team and owner; the three trybe.review bodies are exact and a bad one is refused before anything is
// sent; a 200 answer with { error } throws; after a review both reads are new; a brand with no key never asks for
// the review; the ladder; the video link is read new each time and tried once more; See as client cannot write;
// every write is a write.js name on the list, no innerHTML, and no creator pay is drawn.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { useFixtures, ok, done, NL, CK } from './_fixtures.mjs';
import { setWriter, WRITES } from '../write.js';
import { setReader, isSample } from '../data.js';
import { session } from '../session.js';
import { menuFor, lineOf, canOpen, setFeatures } from '../menu.js';
import { readAll, review, refresh, videoLink, send, reviewState, resetSent, setClock } from '../pages/creators/reads.js';
import { sampleWrite, sampleView, resetSample } from '../pages/creators/sample.js';
import { reviewBody, ladder, ladderCounts, safeUrl, canWrite, byCreator, waitDays, isEarly, strip, tabCounts, personRow, videoRow, totals } from '../pages/creators/model.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR = path.join(ROOT, 'pages', 'creators');
await useFixtures();
assert.ok(isSample(), 'the tests start in the sample world');
const nl = () => session().brands.find(b => b.id === NL);
const lines = (view, role) => menuFor(view, role, { brand: nl() }).flatMap(g => g.lines.map(l => l.id));
const ID = 'submission_5a1f0c2e-7b3d-4c8e-9a61-2f4b8d3c1e07';

let sent = [];
const spy = async (name, body) => { sent.push({ name, body: JSON.parse(JSON.stringify(body)) }); return sampleWrite(name, body); };
const fresh = () => { resetSample(); resetSent(); sent = []; setWriter(spy); };

await ok('menu: no Creators line unless creatorProgram is exactly true; canOpen refuses it by address', () => {
  for (const f of [{}, { creatorProgram: false }, { creatorProgram: 'true' }, { creatorProgram: 1 }, null]) {
    setFeatures(f);
    for (const role of ['owner', 'team', 'client']) assert.ok(!lines('brand', role).includes('creators'), JSON.stringify(f) + ' ' + role);
    assert.ok(!canOpen(lineOf('creators'), 'owner'), 'refused by address when off');
  }
  setFeatures({ creatorProgram: true });
  for (const role of ['owner', 'team']) {
    const l = lines('brand', role);
    assert.equal(l[l.indexOf('creative') + 1], 'creators', role + ': right after Creative');
    assert.ok(canOpen(lineOf('creators'), role));
  }
  assert.ok(!lines('brand', 'client').includes('creators'), 'never a client');
  assert.ok(!canOpen(lineOf('creators'), 'client'));
  assert.deepEqual(lineOf('creators').tabs.map(t => [t.id, t.label]), [['review', 'To review'], ['videos', 'Videos'], ['people', 'People']]);
  setFeatures({});
});
await ok('the router knows the three pages; app.js passes the agency features to the menu', () => {
  const r = fs.readFileSync(path.join(ROOT, 'router.js'), 'utf8');
  for (const t of ['review', 'videos', 'people']) assert.match(r, new RegExp("'creators/" + t + "'"));
  assert.match(fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8'), /setFeatures\(settings\.features \|\| \{\}\)/);
});

await ok('trybe.review: the exact body for approve, changes and reject', async () => {
  fresh();
  await review({ act: NL, id: ID, decision: 'approve' });
  const v = sampleView(NL);
  const id2 = 'submission_7c3f2e4a-9d5f-4eaa-bc83-4f6daf5e3a29', id3 = 'submission_8d4a3f5b-ae6a-4fbb-8d94-5a7eba6f4b3a';
  await review({ act: NL, id: id2, decision: 'changes', comment: '  Show the buckle up close  ' });
  await review({ act: NL, id: id3, decision: 'reject', comment: '' });
  assert.deepEqual(sent, [
    { name: 'trybe.review', body: { act: NL, id: ID, decision: 'approve', comment: '' } },
    { name: 'trybe.review', body: { act: NL, id: id2, decision: 'changes', comment: 'Show the buckle up close' } },
    { name: 'trybe.review', body: { act: NL, id: id3, decision: 'reject', comment: '' } },
  ]);
  assert.ok(v.queue.some(q => q.sub_id === ID), 'an approved video joins the waiting band');
});
await ok('Send back with no note, a bad id or a made up decision is refused before any write', async () => {
  fresh();
  await assert.rejects(review({ act: NL, id: ID, decision: 'changes', comment: '   ' }), /Say what to change/);
  await assert.rejects(review({ act: NL, id: 'sub_123', decision: 'approve' }), /no Trybe id/);
  await assert.rejects(review({ act: NL, id: ID, decision: 'pay' }), /Approve, send back or decline/);
  await assert.rejects(review({ id: ID, decision: 'approve' }), /Pick a brand/);
  assert.deepEqual(sent, [], 'nothing was sent');
  assert.equal(reviewBody({ act: NL, id: ID, decision: 'changes', comment: 'Shorter ' + String.fromCharCode(0x2014) + ' and louder' }).comment, 'Shorter ,  and louder', 'no long dash goes out');
});
await ok('an HTTP 200 answer with { error } throws the server\'s words, and the video may be tried again', async () => {
  fresh();
  setWriter(async () => ({ error: 'Trybe answered 409' }));
  await assert.rejects(review({ act: NL, id: ID, decision: 'approve' }), e => e.message === 'Trybe answered 409' && e.status === 200);
  assert.equal(reviewState(ID, NL), null, 'the worker said no: nothing is held');
  await assert.rejects(send('trybe.sync', { act: NL }), /Trybe answered 409/);
  fresh();
});

/* ---------- one payment per video ---------- */
await ok('Approve is sent once: a second press while sending, and any press after, is refused with no write', async () => {
  fresh();
  let release; const gate = new Promise(r => { release = r; });
  setWriter(async (name, body) => { sent.push({ name, body }); await gate; return sampleWrite(name, body); });
  const first = review({ act: NL, id: ID, decision: 'approve' });
  await new Promise(r => setTimeout(r, 120));
  assert.equal(reviewState(ID, NL), 'sending');
  await assert.rejects(review({ act: NL, id: ID, decision: 'approve' }), /being sent from this browser already/);
  await assert.rejects(review({ act: NL, id: ID, decision: 'reject' }), /being sent from this browser already/);
  release();
  await first;
  assert.equal(reviewState(ID, NL), 'done');
  await assert.rejects(review({ act: NL, id: ID, decision: 'approve' }), /Already reviewed/);
  assert.equal(sent.filter(s => s.name === 'trybe.review').length, 1, 'one write, ever');
});
await ok('Approve is refused when a new read says the video is no longer waiting', async () => {
  fresh();
  await sampleWrite('trybe.review', { act: NL, id: ID, decision: 'approve' });   // reviewed somewhere else
  sent = [];
  await assert.rejects(review({ act: NL, id: ID, decision: 'approve' }), /Already reviewed/);
  assert.deepEqual(sent, []);
  assert.equal(reviewState(ID, NL), 'done');
});

/* the real read path: a test reader, out of the sample world */
const realR = (answers) => {
  const seen = [];
  setReader(async p => { seen.push(p); const k = Object.keys(answers).find(a => p.startsWith(a + '?')); if (!k) throw Object.assign(new Error('No such route ' + p), { status: 404 }); const a = answers[k]; return typeof a === 'function' ? a(p, seen) : JSON.parse(JSON.stringify(a)); });
  return seen;
};
const RV = id => ({ act: NL, count: 1, items: [{ id, creator: 'Maya Torres', product: 'Ridge Belt', created_at: '2026-11-24T15:00:00Z' }] });
const NET = () => Object.assign(new TypeError('Failed to fetch'), {});
await ok('a lost answer: gone = Already reviewed; otherwise held as unknown, the next try waits 3s, then checks before it sends', async () => {
  resetSent();
  let t = 1e12; setClock(() => t);
  /* 1. the write landed but its answer was lost: Trybe no longer lists it */
  let pending = true; const writes = [];
  realR({ '/api/trybe': { act: NL, has_key: true }, '/api/trybe/review': () => (pending ? RV(ID) : { act: NL, items: [] }) });
  setWriter(async () => { writes.push(1); pending = false; throw NET(); });
  await assert.rejects(review({ act: NL, id: ID, decision: 'approve' }), /Already reviewed/);
  assert.equal(reviewState(ID, NL), 'done');
  assert.equal(writes.length, 1);
  /* 2. the re-check still lists it right away: held as unknown anyway (Trybe may be about to take it off) */
  resetSent(); pending = true;
  setWriter(async () => { writes.push(2); throw NET(); });
  await assert.rejects(review({ act: NL, id: ID, decision: 'changes', comment: 'Shorter' }), /may have gone through/);
  assert.equal(reviewState(ID, NL), 'unknown');
  await assert.rejects(review({ act: NL, id: ID, decision: 'changes', comment: 'Shorter' }), /Wait a few seconds/, 'a try inside 3 seconds is refused');
  assert.equal(writes.filter(w => w === 2).length, 1);
  t += 3100;
  setWriter(async () => { writes.push(22); return { ok: true }; });
  await review({ act: NL, id: ID, decision: 'changes', comment: 'Shorter' });
  assert.equal(writes.filter(w => w === 22).length, 1, 'after the wait and a check that it is still waiting, it sends');
  assert.equal(reviewState(ID, NL), 'done');
  /* 3. no answer and no read: unknown; the next try reads first and sends only if still waiting */
  resetSent();
  let readOk = false;
  realR({ '/api/trybe': { act: NL, has_key: true }, '/api/trybe/review': () => { if (!readOk) throw Object.assign(new Error('down'), { status: 503 }); return { act: NL, items: [] }; } });
  setWriter(async () => { writes.push(3); throw NET(); });
  await assert.rejects(review({ act: NL, id: ID, decision: 'reject' }), /may have gone through/);
  assert.equal(reviewState(ID, NL), 'unknown');
  t += 3100;
  await assert.rejects(review({ act: NL, id: ID, decision: 'reject' }), /Could not check/, 'still no read: nothing sent');
  assert.equal(writes.filter(w => w === 3).length, 1);
  readOk = true; t += 3100;
  await assert.rejects(review({ act: NL, id: ID, decision: 'reject' }), /Already reviewed/, 'the read shows it went through');
  assert.equal(writes.filter(w => w === 3).length, 1, 'never sent twice');
  setClock(null); await useFixtures(); resetSent();
});
/* a fake localStorage and a real (not sample) reader and writer, so the shared ledger is in play */
const ID2 = 'submission_7c3f2e4a-9d5f-4eaa-bc83-4f6daf5e3a29';
function ledgerWorld() {
  const mem = new Map();
  globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k) };
  const w = { mem, listed: [ID, ID2], writes: [] };
  realR({ '/api/trybe': { act: NL, has_key: true }, '/api/trybe/review': () => ({ act: NL, items: w.listed.map(id => RV(id).items[0]) }) });
  setWriter(async (name, body) => { w.writes.push(body.decision); if (name === 'trybe.review') w.listed = w.listed.filter(x => x !== body.id); return { ok: true, id: body.id }; });
  resetSent();
  return w;
}
const ledger = w => JSON.parse(w.mem.get('lx6.creators.reviews') || '{}');
const endLedger = async () => { delete globalThis.localStorage; setClock(null); resetSent(); await useFixtures(); };
await ok('the ledger is shared by every tab of the browser and keyed by brand; an approve stays done (90 days)', async () => {
  const w = ledgerWorld();
  try {
    let t = 2e12; setClock(() => t);
    await review({ act: NL, id: ID, decision: 'approve' });
    resetSent({ memory: true });                       // another tab: no memory copy, the same localStorage
    assert.equal(reviewState(ID, NL), 'done', 'another tab sees it');
    assert.equal(reviewState(ID, CK), null, 'keyed by brand');
    w.listed.push(ID);                                 // even if a read still lists it, an approve is never sent twice
    await assert.rejects(review({ act: NL, id: ID, decision: 'approve' }), /Already reviewed/);
    assert.deepEqual(w.writes, ['approve'], 'no second payment from another tab');
    assert.deepEqual(ledger(w)[NL + '|' + ID].d, 'approve');
    t += 89 * 864e5; assert.equal(reviewState(ID, NL), 'done');
    t += 2 * 864e5; assert.equal(reviewState(ID, NL), null, 'an approve runs out after 90 days (Approve reads Trybe first anyway)');
  } finally { await endLedger(); }
});
await ok('a send back or decline is kept 10 minutes, and forgotten when a later read lists the video again', async () => {
  const w = ledgerWorld();
  try {
    let t = 2e12; setClock(() => t);
    await review({ act: NL, id: ID, decision: 'changes', comment: 'Shorter' });
    assert.equal(reviewState(ID, NL), 'done');
    t += 5000;
    w.listed.push(ID);                                 // the creator sent a new cut: pending again, the same id
    await readAll(NL, { fresh: true });
    assert.equal(reviewState(ID, NL), null, 'a read after the decision that lists it clears it');
    await review({ act: NL, id: ID, decision: 'approve' });
    assert.deepEqual(w.writes, ['changes', 'approve'], 'the returned video can be approved');
    await review({ act: NL, id: ID2, decision: 'reject' });
    assert.equal(reviewState(ID2, NL), 'done');
    t += 11 * 60e3;
    assert.equal(reviewState(ID2, NL), null, 'a decline runs out after 10 minutes');
    assert.equal(reviewState(ID, NL), 'done', 'the approve is still kept');
  } finally { await endLedger(); }
});
await ok('a sending left by a closed tab reads as unknown after 10 minutes, so the next decision checks first', async () => {
  const w = ledgerWorld();
  try {
    let t = 2e12; setClock(() => t);
    w.mem.set('lx6.creators.reviews', JSON.stringify({ [NL + '|' + ID2]: { s: 'sending', t } }));
    assert.equal(reviewState(ID2, NL), 'sending');
    await assert.rejects(review({ act: NL, id: ID2, decision: 'reject' }), /try again in a few minutes/);
    t += 9 * 60e3; assert.equal(reviewState(ID2, NL), 'sending');
    t += 2 * 60e3; assert.equal(reviewState(ID2, NL), 'unknown', 'not forgotten: unknown');
    w.listed = w.listed.filter(x => x !== ID2);         // it did go through before the tab closed
    await assert.rejects(review({ act: NL, id: ID2, decision: 'reject' }), /Already reviewed/);
    assert.deepEqual(w.writes, [], 'checked first, nothing sent');
  } finally { await endLedger(); }
});
await ok('two tabs writing keep each other\'s entries (storage is read again right before each write)', async () => {
  const w = ledgerWorld();
  try {
    setClock(() => 2e12);
    await review({ act: NL, id: ID, decision: 'approve' });
    /* another tab writes its own entry after this tab last read storage */
    const o = ledger(w); o[NL + '|' + ID2] = { s: 'done', t: 2e12, d: 'approve' }; w.mem.set('lx6.creators.reviews', JSON.stringify(o));
    const ID3 = 'submission_9e5b4a6c-bf7b-4acc-9ea5-6b8fcb7a5c4b';
    w.listed.push(ID3);
    await review({ act: NL, id: ID3, decision: 'approve' });   // this tab writes again, with its own stale view
    assert.deepEqual(Object.keys(ledger(w)).sort(), [NL + '|' + ID, NL + '|' + ID2, NL + '|' + ID3].sort());
  } finally { await endLedger(); }
});
await ok('the sample world keeps the ledger in this tab only; storage that throws leaves the memory copy', async () => {
  const mem = new Map();
  globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k) };
  try {
    await useFixtures(); fresh();
    assert.ok(isSample());
    await review({ act: NL, id: ID, decision: 'approve' });
    assert.equal(reviewState(ID, NL), 'done');
    assert.equal(mem.size, 0, 'nothing written to localStorage in the sample world');
    const w = ledgerWorld();
    globalThis.localStorage = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); }, removeItem() { throw new Error('blocked'); } };
    await review({ act: NL, id: ID2, decision: 'reject' });
    assert.equal(reviewState(ID2, NL), 'done');
    assert.deepEqual(w.writes, ['reject']);
  } finally { await endLedger(); }
});
await ok('after a yes the answer comes back even when the new read fails (the page takes the video off itself)', async () => {
  resetSent();
  let after = false;
  realR({ '/api/trybe': () => { if (after) throw Object.assign(new Error('Trybe is slow'), { status: 503 }); return { act: NL, has_key: true }; }, '/api/trybe/review': () => RV(ID) });
  setWriter(async () => { after = true; return { ok: true, id: ID }; });
  const r = await review({ act: NL, id: ID, decision: 'reject' });
  assert.deepEqual(r.answer, { ok: true, id: ID });
  assert.equal(r.view, null);
  assert.match(r.readError, /Trybe is slow/);
  assert.equal(reviewState(ID, NL), 'done');
  const page = fs.readFileSync(path.join(DIR, 'page.js'), 'utf8');
  assert.match(page, /filter\(x => x\.id !== id\)/, 'the page drops the reviewed video from its own list');
  assert.match(fs.readFileSync(path.join(DIR, 'review.js'), 'utf8'), /reviewState\(x\.id, st\.act\) !== 'done'/, 'a reviewed video never shows again in this tab');
  await useFixtures(); resetSent();
});
await ok('the sheet: Approve asks with Cancel first, every button is off while sending, and answer() checks the ledger', () => {
  const s = fs.readFileSync(path.join(DIR, 'sheet.js'), 'utf8');
  assert.match(s, /yes: 'Approve and pay', tone: 'bad'/, 'tone bad puts the first focus on Cancel');
  assert.match(s, /if \(!st\.open \|\| st\.busy \|\| locked\(\)\) return;/);
  assert.equal((s.match(/disabled: off/g) || []).length >= 4, true, 'Approve, Send back, Decline and Cancel are off while sending');
  const k = fs.readFileSync(path.join(ROOT, 'kit', 'overlay.js'), 'utf8');
  assert.match(k, /\(tone === 'bad' \? noB : yesB\)\.focus\(\)/, 'the kit confirm starts on Cancel for tone bad');
  assert.match(fs.readFileSync(path.join(DIR, 'page.js'), 'utf8'), /reviewState\(item\.id, act\)/, 'a reviewed video never opens again');
});
await ok('sample: approve takes the video off To review and puts it in the waiting band; Copper Kettle has no key', async () => {
  fresh();
  const before = await readAll(NL);
  assert.equal(before.review.items.length, 5);
  assert.equal(new Set(before.review.items.map(i => i.creator)).size, 3);
  assert.equal(before.view.queue.length, 2);
  const r = await review({ act: NL, id: ID, decision: 'approve' });
  assert.equal(r.review.items.length, 4);
  assert.ok(!r.review.items.some(i => i.id === ID));
  assert.equal(r.view.queue[0].sub_id, ID);
  assert.equal(tabCounts(r.view, r.review).review, 4);
  const ck = await readAll(CK);
  assert.equal(ck.view.has_key, false);
  assert.equal(ck.review, null);
});

/* the real read path: a test reader, out of the sample world */
const real = (answers) => {
  const seen = [];
  setReader(async p => { seen.push(p); const k = Object.keys(answers).find(a => p.startsWith(a + '?')); if (!k) throw Object.assign(new Error('No such route ' + p), { status: 404 }); const a = answers[k]; return typeof a === 'function' ? a(p, seen) : JSON.parse(JSON.stringify(a)); });
  assert.ok(!isSample());
  return seen;
};
const VIEW = { act: NL, has_key: true, synced_at: '2026-11-28T18:00:00Z', account: { trybe_spend: 100, trybe_orders: 2, trybe_cpa: 50, cpa: 40, share: 0.1, days: 30 }, counts: { pending: 1, live: 0, creators: 0, not_launched: 0, oldest: 0 }, queue: [], live: [], creators: [] };
const REVIEW = { act: NL, count: 1, items: [{ id: ID, creator: 'Maya Torres', product: 'Ridge Belt', created_at: '2026-11-24T15:00:00Z' }] };

await ok('a brand with no key never asks for the review (the worker answers 400 there)', async () => {
  const seen = real({ '/api/trybe': { act: CK, has_key: false }, '/api/trybe/review': () => { throw Object.assign(new Error('No Trybe key for this brand yet.'), { status: 400 }); } });
  const r = await readAll(CK, { fresh: true });
  assert.equal(r.view.has_key, false);
  assert.equal(r.review, null);
  assert.deepEqual(seen.filter(p => p.startsWith('/api/trybe/review')), []);
  assert.deepEqual(seen, ['/api/trybe?act=' + CK]);
});
await ok('after a review and after Refresh both reads are new', async () => {
  const seen = real({ '/api/trybe': VIEW, '/api/trybe/review': REVIEW });
  const writes = [];
  setWriter(async (name, body) => { writes.push(name); return { ok: true, id: body.id }; });
  resetSent();
  await readAll(NL);
  await readAll(NL);
  assert.equal(seen.length, 2, 'a second plain read comes from the cache');
  await review({ act: NL, id: ID, decision: 'approve' });
  assert.deepEqual(seen.slice(2), ['/api/trybe/review?act=' + NL, '/api/trybe?act=' + NL, '/api/trybe/review?act=' + NL], 'a new pending check, then both reads');
  await refresh(NL);
  assert.deepEqual(seen.slice(5), ['/api/trybe?act=' + NL, '/api/trybe/review?act=' + NL]);
  assert.deepEqual(writes, ['trybe.review', 'trybe.sync']);
});
await ok('the video link is read new every time, tried once more after a network or server failure, never after a 4xx', async () => {
  let n = 0;
  const seen = real({ '/api/trybe/video': () => { n++; if (n === 1) throw Object.assign(new Error('Bad gateway'), { status: 502 }); return { url: 'https://cdn.example.com/v' + n + '.mp4' }; } });
  assert.equal(await videoLink(NL, ID), 'https://cdn.example.com/v2.mp4', 'one retry after a server failure');
  assert.equal(await videoLink(NL, ID), 'https://cdn.example.com/v3.mp4', 'never a kept link');
  assert.equal(seen.length, 3);
  assert.ok(seen.every(p => p === '/api/trybe/video?act=' + NL + '&sub=' + ID));
  const s404 = real({ '/api/trybe/video': () => { throw Object.assign(new Error('No such video.'), { status: 404 }); } });
  await assert.rejects(videoLink(NL, ID), e => e.status === 404 && /Press Refresh to read it from Trybe/.test(e.message));
  assert.equal(s404.length, 1, 'a 404 is not tried again');
  const s400 = real({ '/api/trybe/video': () => { throw Object.assign(new Error('No Trybe key for this brand yet.'), { status: 400 }); } });
  await assert.rejects(videoLink(NL, ID), /No Trybe key/);
  assert.equal(s400.length, 1, 'a 400 is not tried again');
  await useFixtures();
});
await ok('only https links are drawn for thumbs and video files', () => {
  assert.equal(safeUrl('https://cdn.example.com/a.mp4'), 'https://cdn.example.com/a.mp4');
  for (const bad of ['http://cdn.example.com/a.mp4', 'javascript:alert(1)', 'data:video/mp4;base64,AA', '//cdn.example.com/a', '', null, 'https://x.example.com/a"onerror=1'])
    assert.equal(safeUrl(bad), null, String(bad));
  assert.equal(videoRow({ thumb: 'http://cdn.example.com/t.jpg' }).thumb, null);
  for (const f of ['page.js', 'sheet.js']) assert.match(fs.readFileSync(path.join(DIR, f), 'utf8'), /safeUrl\(/, f + ' passes links through safeUrl');
});

await ok('the ladder: filled = live[] rows with an ad on, outlined = queue[] not launched, 8 squares, the line at 3', () => {
  const view = {
    live: [{ creator_id: 'a', on: 2 }, { creator_id: 'a', on: 1 }, { creator_id: 'a', on: 0 }, { creator_id: 'a', on: 1 }, { creator_id: 'b', on: 1 }],
    queue: [{ creator_id: 'a', state: 'not_launched' }, { creator_id: 'a', state: 'no_spend' }, { creator_id: 'b', state: 'not_launched' }, { creator_id: 'b', state: 'not_launched' }],
  };
  assert.deepEqual(ladderCounts({ creator_id: 'a' }, view), { live: 3, waiting: 1 }, 'an ad off and a no-spend row do not count');
  assert.deepEqual(ladderCounts({ creator_id: 'b' }, view), { live: 1, waiting: 2 });
  assert.deepEqual(ladderCounts({ name: 'Ann' }, { live: [{ creator: 'Ann', on: 1 }], queue: [] }), { live: 1, waiting: 0 }, 'by name when there is no id');
  assert.deepEqual(ladder({ live: 3, waiting: 1 }), { filled: 3, outlined: 1, empty: 4, cap: 8, line: 3, live: 3, waiting: 1, own: true, over: false });
  const big = ladder({ live: 10, waiting: 2 });
  assert.equal(big.filled, 8); assert.equal(big.outlined, 0); assert.equal(big.empty, 0); assert.ok(big.over);
  assert.deepEqual([ladder({ live: 6, waiting: 5 }).filled, ladder({ live: 6, waiting: 5 }).outlined], [6, 2], 'capped at 8 in all, filled first');
  assert.equal(ladder({}).empty, 8);
  assert.equal(personRow({ creator_id: 'a', videos: 4 }, view).ladder.filled, 3, 'People uses the lists, not creators[].videos');
});
await ok('the Videos footnote says the 3 day half is not checked and spend is the last 30 days', () => {
  const v = fs.readFileSync(path.join(DIR, 'videos.js'), 'utf8');
  assert.match(v, /in the last ' \+ days \+ ' days/);
  assert.match(v, /3 days live, is not checked here/);
});
await ok('To review is grouped by creator, oldest first; the wait in days', () => {
  const g = byCreator([
    { id: 'a', creator: 'B', created_at: '2026-11-27T10:00:00Z' }, { id: 'b', creator: 'A', created_at: '2026-11-25T10:00:00Z' },
    { id: 'c', creator: 'B', created_at: '2026-11-24T10:00:00Z' }, { id: 'd', creator: 'A', created_at: '2026-11-28T10:00:00Z' }], '2026-11-28');
  assert.deepEqual(g.map(x => [x.creator, x.items.map(i => i.id)]), [['B', ['c', 'a']], ['A', ['b', 'd']]]);
  assert.equal(g[0].items[0].days, 4);
  assert.equal(waitDays('2026-11-28T23:00:00Z', '2026-11-28'), 0);
  assert.equal(waitDays(null, '2026-11-28'), null);
});
await ok('the strip, Early and the totals row', () => {
  const p = strip(VIEW, 35);
  assert.deepEqual([p.spend, p.cpa, p.goal, p.sales, p.waiting, p.accountCpa], [100, 50, 35, 2, 0, 40]);
  assert.equal(strip(VIEW, 0).goal, null);
  assert.equal(isEarly({ spend: 69 }, 35), true);
  assert.equal(isEarly({ spend: 70 }, 35), false);
  assert.equal(isEarly({ spend: 1 }, null), false, 'no goal, nothing is Early');
  const rows = [videoRow({ spend: 100, orders: 2, revenue: 300, ads: 2, on: 1 }, 35), videoRow({ spend: 50, orders: 0, revenue: 0, ads: 1, on: 1 }, 35)];
  assert.deepEqual(totals(rows), { spend: 150, orders: 2, revenue: 300, ads: 3, on: 2, cpa: 75, roas: 2 });
  assert.equal(totals([videoRow({ spend: 0 })]).roas, null);
});
await ok('See as client, a client and a viewer cannot write; the team and owner can', () => {
  assert.equal(canWrite({ role: 'owner', me: {} }), true);
  assert.equal(canWrite({ role: 'team', me: {} }), true);
  assert.equal(canWrite({ role: 'owner', asClient: true, me: {} }), false);
  assert.equal(canWrite({ role: 'client', me: {} }), false);
  assert.equal(canWrite({ role: 'team', me: { role: 'viewer' } }), false);
});
await ok('no creator pay is drawn: personRow drops earnings, no page file names it', () => {
  const r = personRow({ creator_id: 'x', name: 'A', videos: 1, approved: 2, earnings: 450, spend: 10 });
  assert.ok(!('earnings' in r));
  assert.ok(!JSON.stringify(r).includes('450'));
  const noComments = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"\w])\/\/[^\n]*/g, '$1');
  for (const f of fs.readdirSync(DIR).filter(f => f.endsWith('.js'))) assert.ok(!/earning/i.test(noComments(fs.readFileSync(path.join(DIR, f), 'utf8'))), f + ' names no earnings');
});
await ok('every write on Creators goes through write.js with a name on the list; no fetch, method or innerHTML', () => {
  const names = new Set();
  for (const f of fs.readdirSync(DIR).filter(f => f.endsWith('.js'))) {
    const s = fs.readFileSync(path.join(DIR, f), 'utf8');
    const code = s.replace(/\/\*[\s\S]*?\*\//g, '');
    assert.ok(!/\bfetch\b/.test(code), f + ' has no fetch');
    assert.ok(!/\bmethod\s*:/.test(code), f + ' has no method key');
    assert.ok(!/innerHTML|outerHTML|insertAdjacentHTML|\bhtml\s*:/.test(code), f + ' sets no html');
    for (const m of s.matchAll(/\b(?:send|write)\(\s*'([a-z]+\.[a-z]+)'/g)) names.add(m[1]);
    if (f !== 'reads.js') assert.ok(!/from '\.\.\/\.\.\/write\.js'/.test(s) || /\bsetWriter\b/.test(s), f + ' imports write.js only for setWriter');
    assert.ok(!/\bload\s*\(\s*ctx|async load\(/.test(code) || f === 'reads.js', f + ' has no load()');
  }
  assert.deepEqual([...names].sort(), ['trybe.review', 'trybe.sync']);
  for (const n of names) assert.ok(Object.prototype.hasOwnProperty.call(WRITES, n), n + ' is on the list');
  const M = 'meth' + 'od';
  assert.deepEqual([WRITES['trybe.review'].worker, WRITES['trybe.review'][M], WRITES['trybe.review'].path], ['ah', 'POST', '/api/trybe/review']);
  assert.deepEqual([WRITES['trybe.sync'].worker, WRITES['trybe.sync'][M], WRITES['trybe.sync'].path], ['ah', 'POST', '/api/trybe/sync']);
});
await ok('the three tab modules have no load() and no controls', async () => {
  for (const t of ['review', 'videos', 'people']) {
    const s = fs.readFileSync(path.join(DIR, t + '.js'), 'utf8');
    assert.ok(!/\bload\s*\(/.test(s.replace(/\/\*[\s\S]*?\*\//g, '')), t + ' has no load');
    assert.match(s, /controls: \[\]/);
  }
});

setWriter(null);
done('creators');
