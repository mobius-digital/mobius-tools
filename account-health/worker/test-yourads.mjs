// node test-yourads.mjs : the Your ads page ties each Meta ad to our original card file (src/yourads.js).
import assert from 'node:assert/strict';
import { matchOriginals, withOriginals } from './src/yourads.js';

let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; console.log('ok', m); };
const F = (id, num, ad, version, name, created_at = '2026-11-01 10:00:00', mime = /\.mp4$/.test(name) ? 'video/mp4' : 'image/png') => ({ id, num, ad, version, name, mime, size: 1000, created_at });
const files = [
  F('f1', '14', '14-22', 1, 'IG-14-22.jpg'),
  F('f2a', '14', '14-8', 1, '14-8 Letter still (g-04).png', '2026-11-01 10:00:00'),
  F('f2b', '14', '14-8', 2, '14-8 Letter still (g-04) Dec17.png', '2026-12-02 10:00:00'),
  F('f3', '437', '', 1, 'A-g2-free-pair.mp4'),
  F('f4', '467', '', 1, 'LG-BF19-THREE-B-story.jpg'), F('f5', '467', '', 2, 'LG-BF19-THREE-B-feed.jpg'),
  F('f6', '444', '444-5', 1, '444-5 LZ07_B14.jpg'), F('f7', '450', '450-7', 1, '450-7 LZ07.jpg'),
  F('f8', '52', '', 5, '52---BF-(static-brief)5.png'),
  F('f9', '60', '60-1', 1, '60-1.mp4'),
  F('fx', '99', '', 1, 'brief.pdf', undefined, 'application/pdf'),
];
const launches = [{ ad_id: '900', ad_name: '60-1 | CM | Video', work_file: 'f9' }, { ad_id: '901', ad_name: 'gone', work_file: 'nope' }];
const ads = [
  { id: '1', name: '14-22 He won\'t buy it for himself | for him | Dec17', from: '2026-12-04' },
  { id: '2', name: 'g-04 | Still', from: '2026-11-10' },
  { id: '3', name: 'g-04 | Still', from: '2026-12-04' },
  { id: '4', name: '437 A-g2 Free Pair | Dec17', from: '2026-12-06' },
  { id: '4b', name: '12/6 437 A-g2 Free Pair | Dec17 - Copy', from: '2026-12-06' },
  { id: '5', name: 'LG-BF19-THREE-B | Still v25', from: '2026-11-26' },
  { id: '6', name: 'Links Lizard | LZ07 | Built for the link', from: '2026-11-25' },
  { id: '7', name: '52-5 | Still', from: '2026-11-23' },
  { id: '900', name: 'anything', from: '2026-11-30' },
  { id: '8', name: '60-1 | CM | Video - Copy', from: '2026-11-30' },
  { id: '9', name: 'Trybe Hazel | BF | Video', from: '2026-11-27' },
];
const m = matchOriginals(ads, launches, files);
ok(m.get('1')?.file.id === 'f1' && m.get('1').how === 'label', 'a "14-22" name finds the file labelled 14-22 on card 14');
ok(m.get('2')?.file.id === 'f2a', 'a code in brackets in the file name, the version that existed when the ad started');
ok(m.get('3')?.file.id === 'f2b', 'the same code on a later ad takes the later version');
ok(m.get('4')?.file.id === 'f3' && m.get('4').how === 'code', '"437 A-g2" finds a-g2-*.mp4 on card 437');
ok(m.get('4b')?.file.id === 'f3', 'a leading launch date does not hide the code');
ok(m.get('5')?.file.id === 'f5', 'a code shared by a feed and a story file hands out the feed one');
ok(!m.has('6'), 'a code on two cards is left to Meta (no guess)');
ok(!m.has('7'), 'an unlabelled Frame file is never matched by position');
ok(m.get('900')?.file.id === 'f9' && m.get('900').how === 'launch', 'a Locus launch record wins');
ok(m.get('8')?.file.id === 'f9' && m.get('8').how === 'launchName', 'a "- Copy" of a launched ad finds the same file');
ok(!m.has('9'), 'a creator name with no code is left to Meta');
ok(![...m.values()].some(v => v.file.id === 'fx'), 'only pictures and videos are handed out');
const rows = withOriginals([
  { id: '900', name: 'a', from: '2026-11-30', to: '2026-12-01', live: false },
  { id: '8', name: 'b', from: '2026-11-29', to: '2026-12-07', live: true },
  { id: '9', name: 'c', from: '2026-11-27', to: '2026-11-28', live: false },
], m);
ok(rows.length === 2 && rows[0].orig.f === 'f9' && rows[0].live && rows[0].to === '2026-12-07' && rows[0].from === '2026-11-29', 'two ads of one file show once, live and dates merged');
ok(!rows[1].orig, 'an unmatched ad keeps no orig');
console.log(`\n${n} checks passed`);
