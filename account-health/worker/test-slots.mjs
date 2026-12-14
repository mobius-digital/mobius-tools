/* Offline checks for SLOTS (2026-12-13, Dartee card 460): one ad holds slides (a carousel) and sizes (9x16 / 4x5); only a
 * newer upload of the same slide and size is a new version. prodwork.js slotOf / adOf / adsOf / replacedOf.
 *   node test-slots.mjs      (from account-health/worker) */
import assert from 'node:assert/strict';
import { slotOf, aspectOfWH, aspectPick, aspectOfName, slideOfName, adsOf, replacedOf, adOf, currentOf } from './src/prodwork.js';

let pass = 0, fail = 0;
const t = (name, fn) => { try { fn(); pass++; console.log('ok   ', name); } catch (e) { fail++; console.log('FAIL ', name, '\n     ', e.message); } };
let n = 0;
const f = (ad, name, extra = {}) => ({ id: 'f' + (++n), kind: 'version', ad, name, version: 0, created_at: `2026-12-1${n % 10}`, ...extra });
const vers = list => { const by = {}; for (const x of list) x.version = by[x.ad] = (by[x.ad] || 0) + 1; return list; };

t('sizes from width and height', () => {
  assert.equal(aspectOfWH(1080, 1350), '4x5'); assert.equal(aspectOfWH(1080, 1920), '9x16');
  assert.equal(aspectOfWH(1080, 1080), '1x1'); assert.equal(aspectOfWH(1200, 628), '191x100'); assert.equal(aspectOfWH(1000, 700), '');
});
t('sizes typed by hand', () => { assert.equal(aspectPick('9:16'), '9x16'); assert.equal(aspectPick('1080x1350'), '4x5'); assert.equal(aspectPick('nope'), ''); });
t('sizes in names', () => {
  assert.equal(aspectOfName('Up and Down V3 9x16.mp4'), '9x16'); assert.equal(aspectOfName('S7 pick 4x5.jpg'), '4x5');
  assert.equal(aspectOfName('UD-V1-45.mp4'), '4x5'); assert.equal(aspectOfName('UD-V1-916.mp4'), '9x16');
  assert.equal(aspectOfName('460-11.png'), ''); assert.equal(aspectOfName('S1 quote.jpg'), ''); assert.equal(aspectOfName('story cut.mp4'), '9x16');
});
t('slides in names', () => {
  assert.equal(slideOfName('Up and Down carousel slide 3.jpg'), 3); assert.equal(slideOfName('53-1 card 2 of 3 Head.png'), 2);
  assert.equal(slideOfName('S1 quote.jpg'), 0); assert.equal(slideOfName('slide-12.png'), 12);
});
t('saved fields win over the name', () => assert.deepEqual(slotOf({ name: 'x slide 2 9x16.jpg', slide: 4, aspect: '4x5' }), { slide: 4, aspect: '4x5' }));
t('the ad number ignores a size in the name', () => {
  assert.equal(adOf('Up and Down V3 9x16.mp4', 460), ''); assert.equal(adOf('UD-V1-45.mp4', 460), '');
  assert.equal(adOf('460-11.png', 460), '460-11'); assert.equal(adOf('1350 45-1.png', 45), '45-1');
});

/* card 460 as it really is */
const files = vers([
  f('460-1', 'Up and Down V1 9x16.mp4'), f('460-1', 'Up and Down V1 4x5.mp4'),
  f('460-5', 'Up and Down V5 4x5.mp4'), f('460-5', 'Up and Down V5 9x16.mp4'),
  ...[1, 2, 3, 4, 5, 6].map(k => f('460-10', `Up and Down carousel slide ${k}.jpg`)),
  f('460-2', 'Up and Down V2 9x16.mp4'), f('460-2', 'Up and Down V2 9x16 fixed.mp4'),
]);
const one = ad => adsOf(files, []).find(a => a.ad === ad);

t('two sizes = one ad with both current, not v1 / v2', () => {
  const a = one('460-1');
  assert.deepEqual(a.sizes.sort(), ['4x5', '9x16']); assert.equal(a.current.length, 2); assert.ok(!a.carousel);
});
t('slides = one carousel ad in order', () => {
  const a = one('460-10');
  assert.equal(a.carousel, true); assert.deepEqual(a.cards.map(c => c.k), [1, 2, 3, 4, 5, 6]); assert.equal(a.current.length, 6);
});
t('a re-upload of the same size is a version', () => {
  const a = one('460-2');
  assert.equal(a.versions, 2); assert.equal(a.version, 2); assert.ok(!a.current); assert.ok(!a.sizes);
});
t('the call sits on the newest file and notes count over every slot', () => {
  const a5 = files.filter(x => x.ad === '460-5');
  const comments = [{ file_id: a5[0].id, kind: 'note' }, { file_id: a5[1].id, kind: 'note', fixed: 1 }, { file_id: a5[1].id, kind: 'approval', who: 'James' }];
  const a = adsOf(files, comments).find(x => x.ad === '460-5');
  assert.equal(a.status, 'approved'); assert.equal(a.file_id, a5[1].id); assert.equal(a.notes, 2); assert.equal(a.open, 1);
});
t('clean-up never deletes a 9x16 because a 4x5 came later', () => {
  const gone = replacedOf(files).map(x => x.name);
  assert.deepEqual(gone, ['Up and Down V2 9x16.mp4']);
});
t('clean-up keeps every slide', () => assert.ok(!replacedOf(files).some(x => x.ad === '460-10')));
t('an unknown size is only replaced by another unknown size', () => {
  const fs = vers([f('460-6', 'S1 quote.jpg'), f('460-6', 'S1 quote 9x16.jpg'), f('460-6', 'S1 quote again.jpg')]);
  assert.deepEqual(replacedOf(fs).map(x => x.name), ['S1 quote.jpg']);
  assert.equal(currentOf(fs).length, 2);
});
t('the old carousel card (format Carousel, no slide names) still works', () => {
  const fs = vers([f('53-1', 'a.png'), f('53-1', 'b.png'), f('53-1', 'c.png')]);
  const a = adsOf(fs, [], { carousel: true })[0];
  assert.equal(a.carousel, true); assert.equal(a.cards.length, 3); assert.deepEqual(replacedOf(fs, { carousel: true }), []);
});
t('a re-sent slide takes its own place', () => {
  const fs = vers([f('9-1', 'slide 1.png'), f('9-1', 'slide 2.png'), f('9-1', 'slide 2 v2.png')]);
  const a = adsOf(fs, [])[0];
  assert.deepEqual(a.cards.map(c => c.version), [1, 3]); assert.deepEqual(replacedOf(fs).map(x => x.name), ['slide 2.png']);
});

console.log(`\n${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
