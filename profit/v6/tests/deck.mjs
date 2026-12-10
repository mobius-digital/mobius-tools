// node tests/deck.mjs (from profit/v6). Reports > Monthly > Export as slides (Hiro game plan step 10): the seven slides
// from a report page's data (deckmodel.js), missing numbers say "No data" (never a zero), changes name the month
// before, sample notes never call anything, and the .pptx (pptx.js) is a real zip of well formed XML with a notes page
// per slide. When the unzip and xmllint tools are on this machine, the file is also checked with them. No DOM, no network.
import assert from 'node:assert/strict';
/* the two dashes, built from char codes so this file holds neither */
const EM = String.fromCharCode(0x2014), EN = String.fromCharCode(0x2013), DASH = new RegExp('[' + EM + EN + ']');
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { ok, done } from './_fixtures.mjs';
import { deckSlides, withNotes, sampleNotes, changeWords, clip, fitLines, adWords, DECK_KEYS, DECK_TITLES, MAX_LINES, MAX_CHARS } from '../pages/reports/deckmodel.js';
import { pptxFiles, zipBytes, crc32, xml, EMBER } from '../pages/reports/pptx.js';
import { WRITES } from '../write.js';

const M = (value, prev) => ({ value, compare: prev == null ? null : { value: prev } });
const D = {
  b: { id: 'brand_northlake_golf', name: 'Northlake Golf & Co', currency: 'USD' },
  p: { kind: 'monthly', from: '2026-11-01', to: '2026-11-30' }, prevP: { kind: 'monthly', from: '2026-10-01', to: '2026-10-31' },
  store: M(84210, 78700), spend: { ...M(30100, 30100), breakdown: { rows: [{ id: 'meta', label: 'Meta', value: 24000, share: 0.797 }, { id: 'google', label: 'Google', value: 6100, share: 0.203 }] } },
  mer: M(2.8, 2.6), nc: M(null, 590), ncCost: M(51.2, null), ord: M(1210, 1150), avg: M(69.6, 68.4),
  roas: { meta: { value: 2.17 }, google: { value: null } },
  ads: { rows: [{ name: 'LG-BF19-THREE-B', title: 'The Carver, built to spin', mediaType: 'video', spend: 4000 }, { name: 'Lead form', spend: 9000, campaign: { name: 'Giveaway leads' } }, { name: 'Small', spend: 10 }] },
  emailOwn: { value: 9100, label: 'Email' },
  ch: { rows: [{ at: '2026-11-12T15:00:00Z', summary: 'Budget: campaign "[MD] CBO" daily budget $700 to $900', clientWhy: 'We raised the budget on the ads that sell best.', actor: 'sam@example.com' }, { at: '2026-11-14T15:00:00Z', summary: 'Turn off LG-FV2-B2: ACTIVE to PAUSED', actor: 'sam@example.com' }, { at: '2026-11-13T15:00:00Z', summary: 'Ad paused by Meta' }] },
  row: { status: 'draft' },
  frozenRead: { data: { summary: 'A strong month. Black Friday carried it.', weeks: [{ from: '2026-11-02', sales: 20000 }], this_week: ['Launch the spring polo ads'], need_from_you: [{ text: 'Approve the March sale dates' }] } },
};

await ok('seven slides in the worker\'s order, the brand and month on the title', () => {
  const deck = deckSlides(D);
  assert.deepEqual(deck.slides.map(s => s.key), DECK_KEYS);
  assert.equal(deck.brand, 'Northlake Golf & Co'); assert.equal(deck.title, 'Monthly report, November 2026');
  assert.deepEqual(deck.slides[0].lines, ['November 2026', 'Nov 1 to Nov 30, 2026']);
  assert.equal(deck.file, 'northlake-golf-co-2026-11-report.pptx');
});
await ok('headline numbers: the change against the month before by name; missing says No data, never zero', () => {
  const n = deckSlides(D).slides[1].lines;
  assert.deepEqual(n[0], { label: 'Store sales', value: '$84,210', note: 'Up 7% vs October' });
  assert.equal(n[1].note, 'Flat vs October');
  assert.deepEqual(n[3], { label: 'New customers', value: 'No data', note: null });
  assert.equal(n[4].note, 'Nothing to compare with October');
  assert.equal(changeWords(90, 100, 'May'), 'Down 10% vs May'); assert.equal(changeWords(null, 100, 'May'), null);
});
await ok('sales, ads, email, what worked, next month come from the page data', () => {
  const s = Object.fromEntries(deckSlides(D).slides.map(x => [x.key, x.lines]));
  assert.ok(s.sales.includes('Week of Nov 2: $20,000 in sales'));
  assert.deepEqual(s.ads[1], { label: 'Meta', value: '$24,000', note: '80% of spend' });
  assert.ok(s.ads.includes('Meta ROAS 2.17x (Triple Whale)')); assert.ok(!s.ads.some(l => /Google ROAS/.test(l)), 'no ROAS line without a number');
  assert.ok(s.ads.includes('Top ad: "The Carver, built to spin", $4,000 spent')); assert.ok(!JSON.stringify(s.ads).includes('LG-BF19'), 'no ad code on a slide'); assert.ok(!s.ads.some(l => /Lead form/.test(l)), 'lead ads are not best ads');
  assert.equal(s.email[0].value, '$9,100'); assert.equal(s.email[0].note, '11% of store sales');
  assert.deepEqual(s.worked, ['A strong month.', 'We raised the budget on the ads that sell best.', 'Plus 1 more change to budgets and ads this month.'], 'the team\'s own words, never a Change Log summary');
  assert.deepEqual(s.next, ['Launch the spring polo ads', 'We need from you: Approve the March sale dates']);
});
await ok('every slide fits: at most 7 lines of at most 90 characters, cut at a word; titles match the worker', async () => {
  const long = 'We will launch the new spring polo ads across every placement and test three new hooks against the winner';
  const big = { ...D, frozenRead: { data: { ...D.frozenRead.data, this_week: Array(9).fill(long), need_from_you: Array(4).fill(long) } } };
  for (const sl of deckSlides(big).slides) {
    assert.ok(sl.lines.length <= MAX_LINES, sl.key + ' has ' + sl.lines.length + ' lines');
    for (const l of sl.lines) assert.ok((typeof l === 'string' ? l : l.label + l.value + (l.note || '')).length <= MAX_CHARS + 20, sl.key);
  }
  const next = deckSlides(big).slides.find(x => x.key === 'next').lines;
  assert.equal(next.length, 7); assert.equal(next.filter(l => /^We need from you/.test(l)).length, 2, 'the asks always make it on');
  assert.ok(next[0].endsWith('...') && next[0].length <= MAX_CHARS && !/\s\.\.\.$/.test(next[0]));
  assert.equal(clip('short'), 'short'); assert.equal(fitLines(Array(12).fill('x')).length, MAX_LINES);
  assert.equal(adWords({ name: 'B45', mediaType: 'video' }), 'a video ad'); assert.equal(adWords({ name: 'B45' }), 'an image ad');
  const { DECK_TITLES: W } = await import('../../../account-health/worker/src/reportdeck.js');
  assert.deepEqual(W, DECK_TITLES, 'the AI is told the same slide titles the page draws');
});
await ok('a report with nothing for a slide says so in words', () => {
  const s = Object.fromEntries(deckSlides({ ...D, emailOwn: null, ch: { rows: [] }, frozenRead: null }).slides.map(x => [x.key, x.lines]));
  assert.match(s.email[0], /No email number/);
  assert.deepEqual(s.worked, ['Nothing here yet. Add it in the notes.']);
});
await ok('sample notes: one per slide from its own lines, no dashes', () => {
  const n = sampleNotes(deckSlides(D));
  assert.deepEqual(Object.keys(n), DECK_KEYS);
  assert.match(n.numbers, /^Store sales came in at \$84,210, up 7% vs October\./);
  assert.ok(!DASH.test(JSON.stringify(n)));
});
await ok('the notes go on their slides; the writes are named', () => {
  const deck = withNotes(deckSlides(D), { ads: 'Meta carried it.', bogus: 'x' });
  assert.equal(deck.slides[3].notes, 'Meta carried it.'); assert.equal(deck.slides[0].notes, '');
  assert.deepEqual(Object.values(WRITES['deck.notes']), ['ah', 'POST', '/api/report-deck/notes']);
  assert.deepEqual(Object.values(WRITES['deck.save']), ['ah', 'PUT', '/api/report-deck']);
});

/* ---------- the .pptx ---------- */
const deck = withNotes(deckSlides(D), { title: 'Hello & welcome <team>', numbers: 'Line one\nLine two' });
const files = pptxFiles(deck);
await ok('every part a .pptx needs, one slide and one notes page per slide, ember and the brand on them', () => {
  const names = files.map(f => f.path);
  assert.equal(names[0], '[Content_Types].xml');
  for (const n of ['_rels/.rels', 'ppt/presentation.xml', 'ppt/slideMasters/slideMaster1.xml', 'ppt/slideLayouts/slideLayout1.xml', 'ppt/notesMasters/notesMaster1.xml', 'ppt/theme/theme1.xml', 'docProps/core.xml']) assert.ok(names.includes(n), n);
  assert.equal(names.filter(n => /^ppt\/slides\/slide\d+\.xml$/.test(n)).length, 7);
  assert.equal(names.filter(n => /^ppt\/notesSlides\/notesSlide\d+\.xml$/.test(n)).length, 7);
  const s1 = files.find(f => f.path === 'ppt/slides/slide1.xml').text, s2 = files.find(f => f.path === 'ppt/slides/slide2.xml').text;
  assert.ok(s1.includes(EMBER) && s1.includes('Northlake Golf &amp; Co'));
  assert.ok(s2.includes('Up 7% vs October') && s2.includes('2 of 7'));
  const n1 = files.find(f => f.path === 'ppt/notesSlides/notesSlide1.xml').text, n2 = files.find(f => f.path === 'ppt/notesSlides/notesSlide2.xml').text;
  assert.ok(n1.includes('Hello &amp; welcome &lt;team&gt;'));
  assert.equal((n2.match(/<a:p>/g) || []).length, 2, 'one paragraph per line');
  assert.equal(xml('a\u0001"b'), 'a&quot;b');
});
await ok('the zip: signatures, sizes and CRCs match, names in the order given', () => {
  const z = zipBytes(files), v = new DataView(z.buffer);
  assert.equal(crc32(new TextEncoder().encode('123456789')), 0xCBF43926);
  const end = z.length - 22;
  assert.equal(v.getUint32(end, true), 0x06054b50); assert.equal(v.getUint16(end + 10, true), files.length);
  let at = 0;
  for (const f of files) {
    assert.equal(v.getUint32(at, true), 0x04034b50);
    const data = new TextEncoder().encode(f.text), nl = v.getUint16(at + 26, true);
    assert.equal(new TextDecoder().decode(z.subarray(at + 30, at + 30 + nl)), f.path);
    assert.equal(v.getUint32(at + 18, true), data.length); assert.equal(v.getUint32(at + 14, true), crc32(data));
    at += 30 + nl + data.length;
  }
  assert.equal(v.getUint32(end + 16, true), at, 'the directory starts after the last file');
});
const have = cmd => { try { execFileSync('which', [cmd], { stdio: 'ignore' }); return true; } catch { return false; } };
if (have('unzip') && have('xmllint')) {
  await ok('unzip tests the file and every XML part is well formed (xmllint)', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'deck-')), file = path.join(dir, 'deck.pptx');
    fs.writeFileSync(file, zipBytes(files));
    assert.match(execFileSync('unzip', ['-t', file]).toString(), /No errors detected/);
    execFileSync('unzip', ['-q', file, '-d', path.join(dir, 'x')]);
    for (const f of files) execFileSync('xmllint', ['--noout', path.join(dir, 'x', f.path)]);
    fs.rmSync(dir, { recursive: true, force: true });
  });
}
done('deck');
