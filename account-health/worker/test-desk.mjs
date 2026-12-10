// The Desk's day (blocks.js deskEvents / offsetOn): node test-desk.mjs
import assert from 'node:assert/strict';
import { deskEvents, _offsetOn } from './src/blocks.js';

let n = 0;
const ok = (name, fn) => { fn(); n++; console.log('ok', name); };

ok('Central offset in winter and summer', () => {
  assert.equal(_offsetOn('2026-12-10'), '-06:00');
  assert.equal(_offsetOn('2026-07-01'), '-05:00');
});

ok('rows in time order, all-day first, declined and cancelled left out', () => {
  const rows = deskEvents([
    { kind: 'calls', items: [
      { id: 'a', summary: 'Bonk call', start: { dateTime: '2026-12-10T09:30:00-06:00' }, end: { dateTime: '2026-12-10T10:00:00-06:00' }, attendees: [{ self: true, responseStatus: 'accepted' }, { email: 'x' }], hangoutLink: 'https://meet.example/abc' },
      { id: 'b', summary: 'Skipped', start: { dateTime: '2026-12-10T11:00:00-06:00' }, end: { dateTime: '2026-12-10T11:30:00-06:00' }, attendees: [{ self: true, responseStatus: 'declined' }] },
      { id: 'c', summary: 'Gone', status: 'cancelled', start: { dateTime: '2026-12-10T12:00:00-06:00' } },
    ] },
    { kind: 'lucky', items: [
      { id: 'd', summary: 'Lucky · Promote', start: { dateTime: '2026-12-10T07:00:00-06:00' }, end: { dateTime: '2026-12-10T10:00:00-06:00' }, transparency: 'transparent' },
      { id: 'e', summary: 'Ship the BF page', start: { dateTime: '2026-12-10T07:00:00-06:00' }, end: { dateTime: '2026-12-10T07:30:00-06:00' }, extendedProperties: { private: { locusAction: '42' } } },
    ] },
    { kind: 'routine', items: [{ id: 'f', summary: 'Holiday', start: { date: '2026-12-10' }, end: { date: '2026-12-11' } }] },
  ]);
  assert.deepEqual(rows.map(r => r.id), ['f', 'd', 'e', 'a']);
  assert.equal(rows[0].all_day, true);
  assert.equal(rows[1].free, true);
  assert.equal(rows[2].task, '42');
  assert.equal(rows[3].people, 1);
  assert.equal(rows[3].meet, 'https://meet.example/abc');
  assert.equal(rows[3].cal, 'calls');
});

ok('no lists is an empty day', () => { assert.deepEqual(deskEvents(null), []); });
console.log(`${n} passed`);
