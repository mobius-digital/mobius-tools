// node test-notify-off.mjs (from profit/v5). No DOM, no network.
// The "Off" choice on Profile > How things reach me: the page rules (pages/profile/_notify.js) answer the same as the
// worker's (account-health src/notify.js) for Off, on the catalog of the sample (pages/profile/_sample/delivery.json):
// every cell off whatever channels are on, "Also send to" kept, back to a preset restores, and the samples list it.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import * as page from './pages/profile/_notify.js';
import * as worker from '../../account-health/worker/src/notify.js';

const here = p => fileURLToPath(new URL(p, import.meta.url));
const team = JSON.parse(readFileSync(here('./pages/profile/_sample/delivery.json'), 'utf8'));
const client = JSON.parse(readFileSync(here('./pages/profile/_sample/delivery-client.json'), 'utf8'));
const types = team.catalog.types;
const ALL = { slack_dm: true, email: true, push: true };
let n = 0;
const ok = (name, fn) => { fn(); n++; console.log('ok  ' + name); };

ok('Off is in the page list and both samples, before Custom', () => {
  assert.deepEqual(page.PRESETS, ['only_urgent', 'urgent_brief', 'everything', 'off', 'custom']);
  for (const s of [team, client]) assert.deepEqual(s.catalog.presets.map(p => p.id).slice(-2), ['off', 'custom']);
  assert.deepEqual(team.catalog.presets.map(p => p.id), worker.NOTIFY_PRESETS.map(p => p.id));
  assert.deepEqual(client.catalog.presets.map(p => p.id), worker.CLIENT_PRESETS.map(p => p.id));
  assert.equal(team.catalog.presets.find(p => p.id === 'off').sub, worker.NOTIFY_PRESETS.find(p => p.id === 'off').sub);
});

ok('the page and the worker fill Off the same: every cell off, channels kept', () => {
  const p = page.applyPreset({ preset: 'everything', channels: ALL, types: {} }, types, 'off');
  const w = worker.applyPreset(types, { preset: 'everything', channels: ALL, types: {} }, 'off');
  assert.deepEqual(p.types, w.types);
  assert.deepEqual(p.channels, ALL);
  for (const t of types) for (const c of ['slack_dm', 'email', 'push']) {
    assert.equal(page.cellOn(p, t.id, c), false);
    assert.equal(page.cellOn(p, t.id, c), worker.wants(w, t.id, c));
  }
  assert.equal(page.cellOn(p, types[0].id, 'in_app'), true);
  assert.equal(page.isOff(p), true);
});

ok('a channel change while Off keeps every cell off, on both sides', () => {
  const p = page.applyChannels(page.applyPreset(null, types, 'off'), types, { email: true });
  const w = worker.applyChannels(types, worker.applyPreset(types, worker.cleanNotify({}, types), 'off'), { email: true });
  assert.deepEqual(p.types, w.types);
  assert.ok(Object.values(p.types).every(c => !c.slack_dm && !c.email && !c.push));
});

ok('leaving Off for a preset brings the stored channels back, on both sides', () => {
  const off = page.normalNotify({ preset: 'off', channels: { slack_dm: true } }, types);
  const back = page.applyPreset(off, types, 'everything');
  const wBack = worker.applyPreset(types, worker.cleanNotify({ preset: 'off', channels: { slack_dm: true } }, types), 'everything');
  assert.deepEqual(back.types, wBack.types);
  assert.ok(Object.values(back.types).some(c => c.slack_dm));
});

console.log(`\n${n} checks passed`);
