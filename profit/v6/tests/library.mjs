// node tests/library.mjs (from profit/v6). Creative > Library: the count row, the filters as the exact server query,
// the inspo.save and inspo.note bodies, a 200 answer with { error } throws the server's words, a fresh read after a
// save, "already" adds no second tile, no Add and no note edit for a client or See as client, the cap lines, a
// reference with no picture shows its site and title, every write a name on the list, no innerHTML.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { useFixtures, ok, done, NL, CK } from './_fixtures.mjs';
import { setWriter, WRITES } from '../write.js';
import { isSample } from '../data.js';
import { STUDIO_SOURCE } from '../config.js';
import { canWrite } from '../pages/creative/model.js';
import { assetsFor, inspoFor, send } from '../pages/creative/lib/reads.js';
import { sampleWrite, sampleAssets, sampleInspo, resetSample } from '../pages/creative/lib/sample.js';
import { assetQuery, countRow, capLine, morePhotos, peopleFilter, photoSrc, refFace, withSaved, saveRef, saveNote, settingChips, linkProblem, STUDIO, PHOTO_CAP, REF_CAP, peopleStart, hasLooks, olderThan, createFlow, safeHref } from '../pages/creative/lib/model.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = f => fs.readFileSync(path.join(ROOT, 'pages', 'creative', f), 'utf8');
const noComments = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"\\])\/\/.*$/gm, '$1');
await useFixtures();
assert.ok(isSample(), 'the tests run in the sample world');

let sent = [];
const spy = async (name, body) => { sent.push({ name, body: JSON.parse(JSON.stringify(body)) }); return sampleWrite(name, body); };
const fresh = () => { resetSample(); sent = []; setWriter(spy); };
const NOW = Date.parse('2026-12-01T18:00:00Z');
const daysAgo = n => new Date(NOW - n * 864e5).toISOString();

await ok('the count row: library counts from the server, the rest from the read, a dash with no answer', () => {
  const answer = { counts: { tagged: 120, new: 7, failed: 2 }, looks: 4, items: [
    { people: 2, modified: daysAgo(1) }, { people: 0, modified: daysAgo(10) }, { people: 1, modified: daysAgo(31) }, { people: 0, modified: 'nope' }, { people: 0, source: STUDIO, modified: daysAgo(29) }] };
  const row = countRow(answer, NOW);
  assert.deepEqual(row.map(c => c.label), ['Photos', 'Added in last 30 days', 'With people', 'Waiting for tags', 'Made in Studio']);
  assert.deepEqual(row.map(c => c.value), [127, 3, 2, 7, 4], 'failed photos are not counted; 30 days by the folder date');
  assert.ok(row.every(c => c.note), 'each figure says what it covers');
  assert.deepEqual(countRow(null).map(c => c.value), [null, null, null, null, null], 'no answer is a dash, never 0');
  assert.deepEqual(countRow({ counts: {}, items: [] }).map(c => c.value), [null, null, null, null, null]);
  /* a capped read says the three figures count the newest 400 only */
  const capped = countRow({ counts: { tagged: 900 }, items: Array.from({ length: PHOTO_CAP }, () => ({ people: 1 })) }, NOW);
  assert.equal(capped[2].note, 'Of the newest 400');
  assert.equal(capped[0].value, 900);
  /* the sample library: 14 photos, 3 waiting, 2 made in Studio */
  resetSample();
  const s = countRow(sampleAssets(NL));
  assert.deepEqual([s[0].value, s[3].value, s[4].value], [14, 3, 2]);
});
await ok('the filters build the exact server query; empty filters are left out', () => {
  assert.equal(assetQuery(NL), '/api/assets?act=brand_northlake_golf&limit=400&kind=photos');
  assert.equal(assetQuery(NL, { q: '  man in  a polo ', people: 'yes', setting: 'golf course' }), '/api/assets?act=brand_northlake_golf&q=man+in+a+polo&people=yes&setting=golf+course&limit=400&kind=photos');
  assert.equal(assetQuery(NL, { people: 'no' }), '/api/assets?act=brand_northlake_golf&people=no&limit=400&kind=photos');
  assert.equal(assetQuery(NL, { people: 'studio' }), '/api/assets?act=brand_northlake_golf&source=' + STUDIO_SOURCE + '&limit=400&kind=photos');
  assert.equal(assetQuery(NL, { people: 'all', q: '   ' }), '/api/assets?act=brand_northlake_golf&limit=400&kind=photos');
  /* audit 2026-12-06: finished ads stay out of Photos, and the grid pages past 400 */
  assert.equal(assetQuery(NL, { kind: 'ads' }), '/api/assets?act=brand_northlake_golf&limit=400&kind=ads');
  assert.equal(assetQuery(NL, { kind: 'all' }), '/api/assets?act=brand_northlake_golf&limit=400');
  assert.equal(assetQuery(NL, { offset: 400 }), '/api/assets?act=brand_northlake_golf&limit=400&kind=photos&offset=400');
  assert.equal(countRow({ counts: { tagged: 1000, new: 80 }, ads: 300, items: [{ people: 0 }] })[0].value, 780, 'Photos leaves the finished ads out');
  assert.equal(morePhotos(400, 400, 1080), true, 'Lucky: 400 of 1,080 shown, more to show');
  assert.equal(morePhotos(1080, 280, 1080), false);
  assert.equal(morePhotos(400, 400, null), true, 'a filtered read with a full page may have more');
  assert.equal(morePhotos(120, 120, null), false);
  /* the server wins over a total cached minutes ago (review of #537): a short page or a page that added nothing ends it */
  assert.equal(morePhotos(400, 400, 1080, 0), false, 'a page that added 0 rows hides the button');
  assert.equal(morePhotos(800, 400, 1080, 400), true);
  assert.equal(morePhotos(1000, 200, 1080, 200), false, 'a short page is the end, whatever the cached total says');
  assert.deepEqual(peopleFilter('anything'), { people: '', source: '' });
  /* the sample answers the same filters the way the server does */
  resetSample();
  assert.equal(sampleAssets(NL, { people: 'yes' }).items.every(x => x.people > 0), true);
  assert.equal(sampleAssets(NL, { people: 'studio' }).items.length, 2);
  assert.equal(sampleAssets(NL, { q: 'belt buckle' }).items.length > 0, true);
  assert.equal(sampleAssets(NL, { setting: 'clubhouse' }).items.length, 1);
  assert.deepEqual(settingChips([{ setting: '', n: 3 }, { setting: 'golf course', n: 5 }]), [{ id: 'golf course', label: 'Golf course', n: 5 }]);
});
await ok('inspo.save sends exactly { act, url, note }; the list is read fresh after; the new tile is first', async () => {
  fresh();
  const reads = [];
  const reread = async o => { reads.push(o); return sampleInspo(NL); };
  const before = sampleInspo(NL).items.length;
  const r = await saveRef({ act: NL, url: ' https://ads.example.com/ad/new-one ', note: ' Copy the hook ', send, reread });
  assert.deepEqual(sent, [{ name: 'inspo.save', body: { act: NL, url: 'https://ads.example.com/ad/new-one', note: 'Copy the hook' } }]);
  assert.deepEqual(reads, [{ fresh: true }], 'one fresh read after the save');
  assert.equal(r.already, false);
  assert.equal(r.items.length, before + 1);
  assert.equal(r.items[0].id, r.item.id, 'the new tile is first');
  /* and through the real reads door: the sample read sees it */
  assert.equal((await inspoFor(NL, { fresh: true })).data.items[0].url, 'https://ads.example.com/ad/new-one');
});
await ok('a link saved before answers already and adds no second tile', async () => {
  fresh();
  const reread = async () => sampleInspo(NL);
  const before = sampleInspo(NL).items;
  const r = await saveRef({ act: NL, url: before[2].url, note: '', send, reread });
  assert.equal(r.already, true);
  assert.equal(r.items.length, before.length);
  assert.equal(r.items.filter(x => x.url === before[2].url).length, 1);
  assert.deepEqual(withSaved(before, { item: before[2], already: true }).map(x => x.id), before.map(x => x.id));
  assert.deepEqual(withSaved(before, {}).length, before.length);
});
await ok('a bad link is refused before anything is sent', async () => {
  fresh();
  for (const u of ['', 'not a link', 'javascript:alert(1)', 'ftp://x.example.com']) {
    await assert.rejects(saveRef({ act: NL, url: u, send, reread: async () => ({ items: [] }) }));
    assert.ok(linkProblem(u));
  }
  assert.deepEqual(sent, []);
});
await ok('an HTTP 200 answer with { error } throws the server\'s words, and nothing is read after', async () => {
  const reads = [];
  setWriter(async () => ({ error: 'Pick a brand to save it to.' }));
  await assert.rejects(saveRef({ act: NL, url: 'https://ads.example.com/x', send, reread: async o => { reads.push(o); return { items: [] }; } }),
    e => e.message === 'Pick a brand to save it to.' && e.status === 200);
  assert.deepEqual(reads, []);
  setWriter(async () => ({ error: 'not found' }));
  await assert.rejects(send('inspo.note', { id: 'in_x', note: '' }), /not found/);
});
await ok('inspo.note sends exactly { id, note } and reads fresh', async () => {
  fresh();
  const reads = [];
  const list = await saveNote({ id: 'in_s03', note: '  Use the first three seconds ', send, reread: async o => { reads.push(o); return sampleInspo(NL); } });
  assert.deepEqual(sent, [{ name: 'inspo.note', body: { id: 'in_s03', note: 'Use the first three seconds' } }]);
  assert.deepEqual(reads, [{ fresh: true }]);
  assert.equal(list.find(x => x.id === 'in_s03').note, 'Use the first three seconds');
});
await ok('a client, See as client and a viewer cannot add or edit; the page draws Add and the note box only when it can write', () => {
  assert.equal(canWrite({ role: 'client', me: { role: 'client' } }), false);
  assert.equal(canWrite({ role: 'client', realRole: 'owner', asClient: true, me: { role: 'owner' } }), false);
  assert.equal(canWrite({ role: 'team', me: { role: 'team', access: 'viewer' } }), false);
  assert.equal(canWrite({ role: 'team', me: { role: 'team' } }), true);
  const s = noComments(src('library.js'));
  assert.match(s, /write = canWrite\(s\)/);
  assert.match(s, /write \? button\('Add'/, 'Add is drawn only when the person can write');
  assert.match(s, /if \(!write\) \{ swap\(noteBox/, 'the note is plain text when the person cannot write');
  assert.match(s, /if \(!st\.adding \|\| !write\)/, 'the add panel never draws without write');
});
await ok('the cap lines say the newest 400 photos and the newest 200 references', () => {
  assert.equal(PHOTO_CAP, 400); assert.equal(REF_CAP, 200);
  assert.equal(capLine(399, PHOTO_CAP), null);
  assert.equal(capLine(400, PHOTO_CAP), 'Showing the newest 400');
  assert.equal(capLine(200, REF_CAP), 'Showing the newest 200');
  assert.equal(capLine(12, REF_CAP), null);
  assert.match(assetQuery(NL), /limit=400&kind=photos$/);
});
await ok('a picture that is missing or will not load falls back: photos to the mark, references to site and title', () => {
  assert.equal(photoSrc('https://w.example.com/', NL, { file_id: 'f 1', thumb_key: 'k' }), 'https://w.example.com/assets-img/brand_northlake_golf/f%201');
  assert.equal(photoSrc('https://w.example.com', NL, { file_id: 'f1' }), null, 'no kept picture, no address');
  assert.deepEqual(refFace({ url: 'https://www.shop.example.com/belts', image: null }), { src: null, site: 'shop.example.com', title: 'shop.example.com' });
  assert.deepEqual(refFace({ url: 'https://a.example.com/x', image: 'javascript:1', title: 'T', site: 'a.example.com' }), { src: null, site: 'a.example.com', title: 'T' });
  assert.equal(refFace({ image: 'https://img.example.com/a.jpg' }).src, 'https://img.example.com/a.jpg');
  resetSample();
  assert.equal(sampleInspo(NL).items.filter(x => !x.image && !x.art).length, 1, 'the sample has one reference with no picture');
  const s = noComments(src('library.js'));
  assert.match(s, /img\.addEventListener\('error', \(\) => box\.replaceWith\(words\(\)\)/, 'a broken reference picture is swapped for its words');
  assert.match(noComments(src('sheet.js')), /img\.addEventListener\('error'/, 'a broken photo shows the mark');
});
await ok('reads: an error is never an empty library; another brand has an empty one', async () => {
  resetSample();
  const a = await assetsFor(CK);
  assert.deepEqual([a.error, a.data.items.length, countRow(a.data)[0].value], [null, 0, null]);
  assert.equal((await inspoFor(CK)).data.items.length, 0);
  const r = noComments(src('lib/reads.js'));
  assert.match(r, /error: r\.data \? null : said\(r\.error\) \|\| 'Could not read the photos'/);
  assert.match(noComments(src('library.js')), /if \(!photos\.data\) \{\s*swap\(bodyEl, errorState/);
});
await ok('every write goes through write.js with a name on the list; no fetch, no method, no innerHTML; the page has no load', async () => {
  for (const n of ['inspo.save', 'inspo.note']) {
    assert.ok(Object.prototype.hasOwnProperty.call(WRITES, n), n + ' is on the list');
    assert.equal(WRITES[n].worker, 'profit');
  }
  assert.deepEqual([WRITES['inspo.save'].method, WRITES['inspo.note'].method], ['POST', 'PATCH']);
  const files = ['library.js', ...fs.readdirSync(path.join(ROOT, 'pages', 'creative', 'lib')).map(f => 'lib/' + f)];
  const names = new Set();
  for (const f of files) {
    const s = src(f), c = noComments(s);
    assert.ok(!/\bfetch\b/.test(c), f + ' has no fetch');
    assert.ok(!/\bmethod\s*:/.test(c), f + ' has no method key');
    assert.ok(!/innerHTML|insertAdjacentHTML|outerHTML/.test(s), f + ' has no innerHTML');
    assert.ok(!/\bhtml\s*:/.test(c), f + ' passes no html to h()');
    for (const m of c.matchAll(/\b(?:send|write)\(\s*'([a-z]+\.[a-z]+)'/g)) names.add(m[1]);
    if (f !== 'lib/reads.js') assert.ok(!/from '[./]+write\.js'/.test(s) || /\bsetWriter\b/.test(s), f + ' imports write.js only for setWriter');
  }
  assert.deepEqual([...names].sort(), ['inspo.note', 'inspo.save']);
  const page = (await import('../pages/creative/library.js')).default;
  assert.ok(page && typeof page.render === 'function' && !('load' in page), 'the page reads inside render, no load');
  assert.deepEqual(page.controls, []);
  assert.match(src('library.js'), /SHEET\.leave\(\)/, 'cleanup keeps ?item=');
  assert.match(src('library.js'), /setWriter\(sampleWrite\)[\s\S]*setWriter\(null\)/);
});
await ok('review fix 1: a filtered read older than the base read is read again fresh; Read again and the first filter read go fresh', () => {
  assert.equal(olderThan('2026-12-01T10:00:00Z', '2026-12-01T10:05:00Z'), true);
  assert.equal(olderThan(Date.parse('2026-12-01T10:05:00Z'), Date.parse('2026-12-01T10:05:00Z')), false);
  assert.equal(olderThan(null, Date.now()), false);
  const s = noComments(src('library.js'));
  assert.match(s, /async function readGrid\(\{ fresh = false \} = \{\}\)/);
  assert.match(s, /assetsFor\(act, f, \{ fresh \}\)/);
  assert.match(s, /olderThan\(r\.asOf, photos\.asOf\)[^\n]*assetsFor\(act, f, \{ fresh: true \}\)/);
  assert.match(s, /readGrid\(\{ fresh: true \}\)/, 'Read again reads the filtered grid fresh');
  assert.match(s, /if \(st\.people !== 'all'\) refilter\(\{ fresh: true \}\)/, 'the first filter read after open is fresh');
});
await ok('review fix 2: a saved Made in Studio chip falls back to Everything for a brand with no looks', () => {
  resetSample();
  assert.equal(peopleStart('studio', sampleAssets(NL)), 'studio');
  assert.equal(peopleStart('studio', sampleAssets(CK)), 'all');
  assert.equal(peopleStart('studio', null), 'all');
  assert.equal(peopleStart('yes', sampleAssets(CK)), 'yes');
  assert.equal(peopleStart('bogus', sampleAssets(NL)), 'all');
  assert.equal(hasLooks({ looks: 0, items: [{ source: STUDIO }] }), true);
  assert.equal(hasLooks({ looks: 0, items: [{ source: 'drive' }] }), false);
  assert.match(noComments(src('library.js')), /people: peopleStart\(settingNow\(PEOPLE_KEY, 'all'\)/);
});
await ok('review fix 3: Read again clears the waiting grid', () => {
  const s = noComments(src('library.js'));
  assert.match(s, /if \(await readGrid\(\{ fresh: true \}\)\) st\.pending = false;/);
  assert.match(s, /else \{ gridTicket\+\+; grid = photos; st\.pending = false; \}/);
});
await ok('review fix 4: the page checks its own render ticket; the order rules live in createFlow', () => {
  const s = noComments(src('library.js'));
  assert.match(s, /const live = \(\) => ALIVE && ticket === TICKET;/);
  assert.match(s, /page\(root, ctx, d, my\)/);
  const body = s.slice(s.indexOf('function page('));
  assert.ok(!/!ALIVE\b/.test(body), 'the page body never checks the module flag alone');
  assert.match(body, /await F\.reread\(\)/);
  assert.match(body, /await F\.save\(/);
  assert.match(body, /await F\.note\(/);
  assert.ok(!/\bsaveRef\(|\bsaveNote\(/.test(body), 'every write goes through the flow');
  /* Read again draws whenever the page is live: no answer number on its draw */
  assert.match(body, /if \(live\(\)\) \{ drawTop\(\); drawBody\(\); \}/);
});

/* a promise the test lets go of by hand */
const later = () => { let go; const p = new Promise(r => { go = r; }); return { p, go }; };
const tick = () => new Promise(r => setTimeout(r, 0));
function flowWorld() {
  resetSample(); sent = [];
  const first = { photos: { data: sampleAssets(NL), asOf: 1 }, refs: { data: sampleInspo(NL), asOf: 1 }, link: null };
  const gates = { read: null, send: null, fail: null };
  const newPhotos = () => { const d = sampleAssets(NL); d.counts = { ...d.counts, tagged: d.counts.tagged + 5 }; return d; };
  const F = createFlow({ act: NL, first, view: 'photos',
    /* Read again answers what the server held when it was asked: the list before the save lands */
    readAll: async () => { const snap = { photos: { data: newPhotos(), asOf: 2 }, refs: { data: sampleInspo(NL), asOf: 2 }, link: { url: 'https://drive.example.com/new' } }; if (gates.read) await gates.read.p; return snap; },
    readRefs: async () => sampleInspo(NL),
    send: async (name, body) => { sent.push({ name, body }); if (gates.fail) throw new Error(gates.fail); if (gates.send) await gates.send.p; return sampleWrite(name, body); } });
  return { F, gates, first };
}
await ok('a slow save while Read again runs: the save\'s tile is shown and the page opens Reference ads', async () => {
  /* order 1: Read again answers after the save landed (its list is older than the save) */
  let { F, gates } = flowWorld();
  gates.read = later(); gates.send = later();
  const rr = F.reread(); await tick();
  const sv = F.save({ url: 'https://ads.example.com/ad/slow-one', note: 'slow' }); await tick();
  gates.send.go(); const r = await sv;
  gates.read.go(); const a = await rr;
  assert.equal(a.refsApplied, false, 'the older list from Read again is not applied');
  assert.equal(F.state.refs.data.items[0].url, 'https://ads.example.com/ad/slow-one', 'the saved tile is first');
  assert.equal(F.state.newId, r.item.id);
  assert.equal(F.state.view, 'refs');
  /* order 2: Read again answers before the save lands; the save still applies its own list last */
  ({ F, gates } = flowWorld());
  gates.read = later(); gates.send = later();
  const rr2 = F.reread(); await tick();
  const sv2 = F.save({ url: 'https://ads.example.com/ad/slow-two', note: '' }); await tick();
  gates.read.go(); assert.equal((await rr2).refsApplied, true);
  gates.send.go(); await sv2;
  assert.equal(F.state.refs.data.items[0].url, 'https://ads.example.com/ad/slow-two');
  assert.equal(F.state.view, 'refs');
  assert.equal(F.state.refs.data.items.filter(x => x.url === 'https://ads.example.com/ad/slow-two').length, 1);
});
await ok('a save during Read again: photos, counts and the folder link still update', async () => {
  const { F, gates, first } = flowWorld();
  gates.read = later();
  const before = countRow(first.photos.data)[0].value;
  const rr = F.reread(); await tick();
  await F.save({ url: 'https://ads.example.com/ad/during', note: '' });
  gates.read.go(); await rr;
  assert.equal(F.state.photos.asOf, 2, 'the new photo read is applied');
  assert.equal(countRow(F.state.photos.data)[0].value, before + 5, 'the counts moved');
  assert.equal(F.state.link.url, 'https://drive.example.com/new');
  assert.equal(F.state.refs.data.items[0].url, 'https://ads.example.com/ad/during', 'and the save\'s list stays');
});
await ok('a failed save moves nothing: Read again still applies its list; a note save applies its own list', async () => {
  const { F, gates } = flowWorld();
  gates.read = later();
  const w0 = F.writes;
  const rr = F.reread(); await tick();
  await assert.rejects(F.save({ url: 'not a link' }));
  gates.fail = 'Pick a brand to save it to.';
  await assert.rejects(F.save({ url: 'https://ads.example.com/ad/refused' }), /Pick a brand/);
  gates.fail = null;
  assert.equal(F.writes, w0, 'a refused save never moves the counter');
  gates.read.go();
  assert.equal((await rr).refsApplied, true, 'so Read again keeps its list');
  const list = await F.note({ id: 'in_s03', note: 'From the note' });
  assert.equal(F.state.refs.data.items.find(x => x.id === 'in_s03').note, 'From the note');
  assert.equal(list.length, F.state.refs.data.items.length);
});
await ok('review fix 5: the stored source word comes from config.js, not the product name', () => {
  assert.equal(STUDIO, STUDIO_SOURCE);
  assert.ok(!/APP_WORD|APP_NAME/.test(noComments(src('lib/model.js'))), 'model.js does not build the source from the product name');
  assert.equal(sampleAssets(NL, { people: 'studio' }).items.every(x => x.source === STUDIO_SOURCE), true);
});
await ok('review fix 6: links are checked with the URL parser, http and https only', () => {
  assert.equal(safeHref('https://drive.example.com/f/1'), 'https://drive.example.com/f/1');
  assert.equal(safeHref('http://a.example.com'), 'http://a.example.com/');
  for (const bad of ['javascript:alert(1)', 'JAVASCRIPT:alert(1)', 'data:text/html,x', 'ftp://a.example.com', 'https://', 'not a link', '', null, '//a.example.com']) assert.equal(safeHref(bad), null, String(bad));
  const s = noComments(src('library.js'));
  assert.ok(!/const safeHref/.test(s), 'the page uses the model check');
  assert.match(s, /href: safeHref\(link\.url\)/);
  assert.match(s, /href: safeHref\(it\.url\)/);
});
await ok('sample mode with no writer sends nothing', async () => {
  setWriter(null);
  globalThis.fetch = async () => { throw new Error('no network in tests'); };
  assert.deepEqual(await send('inspo.save', { act: NL, url: 'https://ads.example.com/z', note: '' }), { ok: true, sample: true });
});

await ok('Made by us: every file on the brand\'s cards, newest first, its card, who and Meta in words; search over the names', async () => {
  const { madeFor } = await import('../pages/creative/lib/reads.js');
  const { sampleMade } = await import('../pages/creative/lib/sample.js');
  const { madeAt, metaWord, madeMatches, cardHref, MADE_CAP, STAGE_WORD } = await import('../pages/creative/lib/model.js');
  resetSample();
  const r = await madeFor(NL);
  assert.equal(r.error, null);
  const f = r.data.files;
  assert.ok(f.length >= 12, 'the sample has files on several cards');
  assert.ok(f.every((x, i) => i === 0 || String(f[i - 1].created_at) >= String(x.created_at)), 'newest first');
  assert.ok(f.some(x => x.video) && f.some(x => x.meta && x.meta.state === 'on') && f.some(x => x.from_frame), 'videos, live ads and a Frame import');
  assert.deepEqual(sampleMade(CK).files, [], 'another sample brand has none');
  assert.equal((await madeFor(CK)).data.files.length, 0);
  assert.equal(madeAt('2026-12-05 14:10:00'), '2026-12-05T14:10:00Z', 'D1 time is UTC');
  assert.equal(madeAt('2026-12-05T14:10:00Z'), '2026-12-05T14:10:00Z');
  assert.deepEqual([metaWord({ state: 'on' }), metaWord({ state: 'paused' }), metaWord({ state: 'in' }), metaWord(null)], ['Live in Meta', 'Paused in Meta', 'In Meta', null]);
  const x = { name: 'Northlake_434-1_4x5_v2.jpg', num: '434', title: 'Holiday sale images', ad: '434-1', by: 'Casey Brooks' };
  assert.equal(madeMatches(x, ''), true);
  assert.equal(madeMatches(x, '#434 holiday'), true);
  assert.equal(madeMatches(x, 'casey 4x5'), true);
  assert.equal(madeMatches(x, 'gift'), false);
  assert.equal(cardHref('northlake-golf', 'card_434'), '#/brand/northlake-golf/creative/production?card=card_434');
  assert.equal(MADE_CAP, 400);
  assert.equal(STAGE_WORD.scheduled, 'Scheduled');
  const s = noComments(src('lib7.js'));
  assert.match(s, /id: 'made', label: 'Made by us'/, 'the tab');
  assert.match(s, /madeFor\(act, \{ fresh \}\)/, 'read beside the rest, through reads.js');
  assert.ok(!/\bfetch\b/.test(s), 'no fetch');
});

setWriter(null);
done('library');
