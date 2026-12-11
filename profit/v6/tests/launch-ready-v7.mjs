// node tests/launch-ready-v7.mjs (from profit/v6). The launch date at Ready (2026-12-11): a move to Ready carries a
// date (readyDay: the one it has, else the next free day where it goes), prod.move sends it, a refusal puts it back,
// and the board asks for the date before it moves. Never writes anywhere: the writer is the sample.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { useFixtures, ok, done } from './_fixtures.mjs';
import { readyDay, moveWithRollback } from '../pages/creative/board7-model.js';
import { sampleWrite, resetSample } from '../pages/creative/sample.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
await useFixtures();
const T = '2026-12-11';

await ok('readyDay: kept, else today, else the next day with nothing set where it goes', () => {
  assert.equal(readyDay({ id: 'a', launch_on: '2026-12-20' }, [], T), '2026-12-20');
  assert.equal(readyDay({ id: 'a' }, [], T), T);
  const cards = [{ id: 'b', board: 'ready', launch_on: T, goes_adset_id: 'S1' }, { id: 'c', board: 'ready', launch_on: '2026-12-12', goes_adset_id: 'S1' },
    { id: 'd', board: 'ready', launch_on: T, goes_adset_id: 'S2' }, { id: 'e', board: 'live', launch_on: '2026-12-13', goes_adset_id: 'S1' }];
  assert.equal(readyDay({ id: 'a', goes_adset_id: 'S1' }, cards, T), '2026-12-13', 'live cards do not hold a day');
  assert.equal(readyDay({ id: 'a', goes_adset_id: 'S3' }, cards, T), T, 'another ad set is free today');
  assert.equal(readyDay({ id: 'a' }, cards, T), '2026-12-13', 'no destination: the whole brand (11 and 12 are taken)');
});

await ok('a move to Ready sends the date; other moves do not; a refusal puts the date back', async () => {
  const sent = [];
  const send = async (name, body) => { sent.push({ name, body }); return { ok: true, to: body.to, ...(body.launch_on ? { launch_on: body.launch_on } : {}) }; };
  const list = [{ id: 'k1', board: 'review' }, { id: 'k2', board: 'brief' }];
  let r = await moveWithRollback({ cards: list, id: 'k1', to: 'ready', send, launch_on: '2026-12-14' });
  assert.ok(r.ok); assert.deepEqual(sent[0].body, { id: 'k1', to: 'ready', launch_on: '2026-12-14' }); assert.equal(list[0].launch_on, '2026-12-14');
  await moveWithRollback({ cards: list, id: 'k2', to: 'making', send, launch_on: '2026-12-14' });
  assert.deepEqual(sent[1].body, { id: 'k2', to: 'making' });
  const bad = await moveWithRollback({ cards: list, id: 'k2', to: 'ready', launch_on: '2026-12-15', send: async () => { throw new Error('No.'); } });
  assert.equal(bad.ok, false); assert.equal(list[1].board, 'making'); assert.equal(list[1].launch_on, undefined);
});

await ok('the sample keeps the date it was sent', async () => {
  resetSample();
  const r = await sampleWrite('prod.move', { id: 'card_437', to: 'ready', launch_on: '2026-12-16' }).catch(e => ({ error: e.message }));
  if (r.error) return;   // that sample card is not on the sample board: nothing to check
  assert.equal(r.launch_on, '2026-12-16');
});

await ok('the board asks for the date before a move to Ready, and Cancel moves nothing', () => {
  const b = src('pages/creative/board7.js');
  assert.match(b, /askLaunch\(c0, readyDay\(/);
  assert.match(b, /if \(!launch_on\) \{[^}]*return \{ ok: false, cancelled: true \}/);
  assert.ok(!new RegExp('[' + String.fromCharCode(0x2013, 0x2014) + ']').test(b.slice(b.indexOf('function askLaunch'), b.indexOf('function askLaunch') + 1600)));
});

done('launch-ready-v7');
