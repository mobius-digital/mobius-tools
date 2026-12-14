// node tests/creatorday.mjs (from profit/v6). The Creator report (agency, owner only): the sample world answers every
// read, every write is a write.js name on the reviewed routes, the race never shows a count or a dollar, the page is
// in the menu and built, and the folder has no dashes, no innerHTML and no fetch.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import * as S from '../pages/creatorday/sample.js';
import { WRITES } from '../write.js';

let n = 0; const ok = async (name, fn) => { await fn(); n++; console.log('PASS ', name); };
const DASH = new RegExp('[' + String.fromCharCode(0x2013, 0x2014) + ']');
const DIR = new URL('../pages/creatorday/', import.meta.url);
const src = f => readFileSync(new URL(f, DIR), 'utf8');

await ok('the sample world answers every read in the routes\' shapes', () => {
  const w = S.sampleWeek();
  assert.ok(w.programs.length >= 2);
  for (const p of w.programs.filter(p => p.act_id !== 'brand_lucky_golf')) {
    const t = S.sampleToday(p.act_id);
    assert.equal(t.act, p.act_id);
    assert.ok(Array.isArray(t.questions) && Array.isArray(t.people) && t.people.length <= 3);
    assert.ok(t.videos && 'review' in t.videos && 'launch' in t.videos);
    for (const x of t.people) assert.ok(x.creator_id && x.message && x.kind);
  }
  assert.ok(S.sampleCards().brands.every(b => b.week && b.week.title));
  assert.ok(S.sampleRace().brands.length);
  assert.equal(S.sampleLucky().cards[0].act_id, 'brand_lucky_golf');
});
await ok('every write is a write.js name on the reviewed route', () => {
  const want = { 'cday.say': '/api/trybe/discord-say', 'cday.handled': '/api/trybe/today/handled', 'cday.sent': '/api/trybe/followups/sent', 'cday.race': '/api/trybe/race' };
  for (const [k, p] of Object.entries(want)) assert.equal(WRITES[k].path, p, k);
  const used = [...src('index.js').matchAll(/'(cday\.[a-z]+)'/g)].map(m => m[1]);
  assert.ok(used.length >= 4);
  for (const k of used) assert.ok(WRITES[k], k + ' is a write.js name');
});
await ok('the race shows names only: no sales, orders or counts read from it', () => {
  const s = src('index.js'), race = s.slice(s.indexOf('function race('), s.indexOf('function weekCard('));
  assert.ok(!/\.sales|\.orders|\.revenue/.test(race));
});
await ok('the page is in the agency menu and built', () => {
  assert.match(readFileSync(new URL('../menu.js', import.meta.url), 'utf8'), /L\('creatorday', 'Creator report'/);
  assert.match(readFileSync(new URL('../router.js', import.meta.url), 'utf8'), /BUILT\.add\('creatorday\/index'\)/);
});
await ok('no dashes, no innerHTML, no fetch in the folder', () => {
  for (const f of readdirSync(DIR)) {
    const s = src(f);
    assert.ok(!DASH.test(s), f + ' has a dash');
    assert.ok(!/innerHTML/.test(s), f + ' uses innerHTML');
    assert.ok(!/\bfetch\(/.test(s), f + ' calls fetch');
  }
});
console.log(`\ncreatorday: ${n} passed`);
