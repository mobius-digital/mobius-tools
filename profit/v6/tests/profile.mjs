// node tests/profile.mjs (from profit/v6). 1. pages/profile/notify.js passes the cases of profit/v5/test-notify.mjs
// (the same fill and custom rules as the worker), on the v6 sample catalog (the same catalog as v5's sample), and
// gives the same answers as v5's _notify.js on every preset, channel and cell. 2. Off: selected exactly when every
// outside channel is off; it sends the channels body (and morning_dm off); with 'off' in the catalog, the preset body.
// 3. Saved columns list and delete. No DOM, no network.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ok, done, useFixtures } from './_fixtures.mjs';
import { APP_NAME } from '../config.js';
import * as N from '../pages/profile/notify.js';
import * as V5 from '../../v5/pages/profile/_notify.js';
import { resetProfileSample, sampleDelivery } from '../pages/profile/sample.js';
import page, { saveOff, saveChannel, saveMorning, MORNING_KEY } from '../pages/profile/index.js';
import { savedColumns, deleteColumns, tableName } from '../pages/profile/reads.js';
import { saveView } from '../kit/layout.js';
import { saveSetting, settingNow } from '../data.js';
import { setWriter } from '../write.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
await useFixtures();
const { fillPreset, defaultNotify, normalNotify, applyPreset, applyChannels, applyCell, isCustom, cellOn, isClientCatalog, previewPath, groupTitle, brandLine, copyNotes } = N;
const sample = sampleDelivery(), clientSample = sampleDelivery({ client: true });
const types = sample.catalog.types;
const on = (notify, ch) => Object.entries(notify.types).filter(([, c]) => c[ch]).map(([id]) => id).sort();
const ids = preset => types.filter(t => t.presets.includes(preset)).map(t => t.id).sort();
const urgent = types.filter(t => t.group === 'urgent').map(t => t.id).sort();

/* ---------- 1. the v5 cases (profit/v5/test-notify.mjs), on v6 notify.js ---------- */
await ok('the catalog has every group and preset', () => {
  assert.ok(types.length >= 10);
  assert.deepEqual([...new Set(types.map(t => t.group))].sort(), ['brief', 'needs_me', 'urgent']);
  assert.deepEqual(sample.catalog.presets.map(p => p.id), ['only_urgent', 'urgent_brief', 'everything', 'custom']);
  assert.equal(sample.catalog.channels.find(c => c.id === 'in_app').name, 'In ' + APP_NAME);
});
await ok('the default sends nothing outside the app', () => {
  const d = defaultNotify(types);
  assert.equal(d.preset, 'urgent_brief');
  assert.deepEqual(d.channels, { slack_dm: false, email: false, push: false });
  for (const ch of ['slack_dm', 'email', 'push']) assert.deepEqual(on(d, ch), []);
  for (const t of types) assert.equal(cellOn(d, t.id, 'in_app'), true);
  assert.deepEqual(normalNotify(null, types), d);
});
await ok('each preset fills the right cells for the channels that are on', () => {
  const ch = { slack_dm: true, email: false, push: false };
  for (const p of ['only_urgent', 'urgent_brief', 'everything']) {
    const cells = fillPreset(types, p, ch);
    assert.deepEqual(Object.keys(cells).sort(), types.map(t => t.id).sort());
    assert.deepEqual(Object.entries(cells).filter(([, c]) => c.slack_dm).map(([id]) => id).sort(), ids(p));
    assert.ok(Object.values(cells).every(c => !c.email && !c.push));
  }
  assert.deepEqual(ids('only_urgent'), urgent);
  assert.deepEqual(ids('urgent_brief'), [...urgent, 'morning_brief'].sort());
  assert.equal(ids('everything').length, types.length);
  assert.deepEqual(fillPreset(sample.catalog, 'everything', ch), fillPreset(types, 'everything', ch));
});
await ok('picking a preset sets it and refills; custom is not a choice', () => {
  let s = applyChannels(defaultNotify(types), types, { slack_dm: true });
  s = applyPreset(s, types, 'everything');
  assert.equal(s.preset, 'everything');
  assert.equal(on(s, 'slack_dm').length, types.length);
  assert.deepEqual(applyPreset(s, types, 'custom'), s);
});
await ok('a channel change refills unless custom', () => {
  let s = applyPreset(defaultNotify(types), types, 'only_urgent');
  s = applyChannels(s, types, { email: true });
  assert.equal(s.preset, 'only_urgent');
  assert.deepEqual(on(s, 'email'), urgent);
  assert.deepEqual(on(s, 'slack_dm'), []);
  s = applyCell(s, types, 'morning_brief', 'email', true);
  assert.equal(s.preset, 'custom');
  const off = applyChannels(s, types, { email: false });
  assert.equal(off.preset, 'custom');
  assert.equal(off.types.morning_brief.email, true);
  assert.equal(cellOn(off, 'morning_brief', 'email'), false);
  const back = applyChannels(off, types, { email: true });
  assert.equal(cellOn(back, 'morning_brief', 'email'), true);
  assert.deepEqual(on(back, 'email'), [...urgent, 'morning_brief'].sort());
});
await ok('one cell edit sets custom and is never matched back to a preset', () => {
  let s = applyChannels(defaultNotify(types), types, { slack_dm: true });
  assert.equal(isCustom(s), false);
  s = applyCell(s, types, 'spend_low', 'slack_dm', false);
  assert.equal(isCustom(s), true);
  assert.equal(s.types.spend_low.slack_dm, false);
  s = applyCell(s, types, 'spend_low', 'slack_dm', true);
  assert.equal(s.preset, 'custom');
  assert.deepEqual(on(s, 'slack_dm'), ids('urgent_brief'));
  assert.deepEqual(applyCell(s, types, 'nope', 'slack_dm', true), s);
  assert.deepEqual(applyCell(s, types, 'spend_low', 'in_app', false), s);
});
await ok('a saved notify is cleaned against the catalog', () => {
  const raw = { preset: 'custom', channels: { slack_dm: 1, fax: true }, types: { spend_high: { slack_dm: 1, fax: true }, gone: { slack_dm: true } } };
  const s = normalNotify(raw, types);
  assert.deepEqual(s.channels, { slack_dm: true, email: false, push: false });
  assert.deepEqual(s.types.spend_high, { slack_dm: true, email: false, push: false });
  assert.equal('gone' in s.types, false);
  assert.equal(Object.keys(s.types).length, types.length);
  assert.equal(normalNotify({ preset: 'weird' }, types).preset, 'urgent_brief');
});
await ok('the sample state matches its preset', () => {
  assert.deepEqual(normalNotify(sample.notify, types).types, sample.notify.types);
});
await ok('the client page: its own list, the same rules, its own brand, client words', () => {
  const ct = clientSample.catalog.types;
  assert.equal(isClientCatalog(clientSample), true);
  assert.equal(isClientCatalog(sample), false);
  assert.equal(isClientCatalog({ preview: true }), false);
  assert.ok(ct.every(t => /^client_/.test(t.id)));
  const teamIds = new Set(types.map(t => t.id));
  assert.ok(ct.every(t => !teamIds.has(t.id)));
  const d = normalNotify(clientSample.notify, ct);
  assert.equal(d.preset, 'urgent_brief');
  for (const ch of ['slack_dm', 'email', 'push']) assert.deepEqual(on(d, ch), []);
  const e = applyChannels(applyPreset(d, ct, 'only_urgent'), ct, { email: true });
  assert.deepEqual(on(e, 'email'), ['client_approval_due']);
  assert.deepEqual(on(applyPreset(e, ct, 'urgent_brief'), 'email'), ['client_approval_due', 'client_daily', 'client_reports']);
  assert.equal(isCustom(applyCell(e, ct, 'client_replies', 'email', true)), true);
  assert.equal(brandLine(clientSample.brands), 'About Northlake Golf only.');
  assert.equal(brandLine([{ name: 'A' }, { name: 'B' }, { name: 'C' }]), 'About A, B and C only.');
  assert.equal(brandLine([]), '');
  assert.equal(previewPath('brand_northlake_golf'), '/api/me/delivery?as=client&act=brand_northlake_golf');
  assert.equal(previewPath(null), '/api/me/delivery?as=client');
  assert.deepEqual(['urgent', 'needs_me', 'brief'].map(g => groupTitle(g, true)), ['Due soon', 'Waiting on you', 'Updates and reports']);
  assert.deepEqual(['urgent', 'needs_me', 'brief'].map(g => groupTitle(g)), ['Urgent', 'Needs you', 'Morning']);
  assert.ok(!copyNotes(ct, { client: true }).some(x => /slack/i.test(x)));
});
await ok('v6 and v5 give the same state for every preset, channel and cell from every start', () => {
  const starts = [null, sample.notify, defaultNotify(types), applyCell(applyChannels(defaultNotify(types), types, { slack_dm: true }), types, 'outage', 'slack_dm', false)];
  const chans = [{ slack_dm: true }, { email: true }, { slack_dm: false, email: false, push: false }, { push: true, slack_dm: true }];
  let n = 0;
  for (const s0 of starts) {
    assert.deepEqual(normalNotify(s0, types), V5.normalNotify(s0, types)); n++;
    for (const p of N.PRESETS) { assert.deepEqual(applyPreset(s0, types, p), V5.applyPreset(s0, types, p)); n++; }
    for (const c of chans) { assert.deepEqual(applyChannels(s0, types, c), V5.applyChannels(s0, types, c)); n++; }
    for (const t of types) for (const ch of ['slack_dm', 'email', 'push', 'in_app']) { assert.deepEqual(applyCell(s0, types, t.id, ch, true), V5.applyCell(s0, types, t.id, ch, true)); n++; }
  }
  assert.ok(n > 200);
});
await ok('no dashes and no product name typed in the profile files', () => {
  const DASH = new RegExp('[' + String.fromCharCode(0x2013, 0x2014) + ']');
  for (const f of ['notify.js', 'index.js', 'reads.js', 'sample.js', 'style.js']) {
    const s = fs.readFileSync(path.join(ROOT, 'pages/profile', f), 'utf8');
    assert.ok(!DASH.test(s), f);
    assert.ok(!new RegExp('\\b' + APP_NAME + '\\b').test(s), f);
  }
});

/* ---------- 2. Off ---------- */
await ok('Off is selected exactly when every outside channel is off', () => {
  assert.equal(N.isOff(defaultNotify(types)), true);
  assert.equal(N.isOff(normalNotify(sample.notify, types)), false);
  for (const ch of ['slack_dm', 'email', 'push']) assert.equal(N.isOff(applyChannels(defaultNotify(types), types, { [ch]: true })), false, ch);
  const off = N.applyOff(normalNotify(sample.notify, types), sample.catalog);
  assert.equal(N.isOff(off), true);
  for (const t of types) { assert.equal(cellOn(off, t.id, 'in_app'), true, 'In the app stays on'); for (const ch of ['slack_dm', 'email', 'push']) assert.equal(cellOn(off, t.id, ch), false); }
});
await ok('picking Off sends the channels body, then morning_dm off (the morning line DM reads only that)', async () => {
  resetProfileSample();
  saveSetting(MORNING_KEY, null);
  const sent = [];
  setWriter(async (name, body) => { sent.push({ name, body }); return { ok: true }; });
  const r = await saveOff(sampleDelivery().catalog, { morning: true });
  assert.equal(r.morning_dm, false);
  assert.equal(r.partial, undefined);
  assert.deepEqual(sent, [
    { name: 'me.delivery', body: { notify: { channels: { slack_dm: false, email: false, push: false } } } },
    { name: 'me.prefs', body: { morning_dm: false } },
  ]);
  assert.equal(N.isOff(sampleDelivery().notify), true, 'the sample answer reads back as Off');
  setWriter(null);
});
await ok('with a real off preset in the catalog, Off sends { notify: { preset: "off" } }', async () => {
  resetProfileSample({ offPreset: true });
  const cat = sampleDelivery().catalog;
  assert.equal(N.hasOffPreset(cat), true);
  const sent = [];
  setWriter(async (name, body) => { sent.push({ name, body }); return { ok: true }; });
  await saveOff(cat);
  assert.deepEqual(sent[0], { name: 'me.delivery', body: { notify: { preset: 'off' } } });
  assert.equal(N.isOff(sampleDelivery().notify), true);
  setWriter(null);
  resetProfileSample();
});
await ok('leaving Off brings the morning DM back; it stays off when it was off before', async () => {
  resetProfileSample();
  const types = sampleDelivery().catalog.types;
  const sent = [];
  setWriter(async (name, body) => { sent.push({ name, body }); return { ok: true }; });
  /* on before Off */
  const before = normalNotify(sampleDelivery().notify, types);
  await saveOff(sampleDelivery().catalog, { morning: true });
  const off = normalNotify(sampleDelivery().notify, types);
  assert.equal(N.isOff(off), true);
  assert.equal((await import('../pages/profile/sample.js')).samplePrefs().prefs.morning_dm, false);
  sent.length = 0;
  const r = await saveChannel(off, types, 'slack_dm', true);
  assert.deepEqual(sent, [
    { name: 'me.delivery', body: { notify: { channels: { slack_dm: true, email: false, push: false } } } },
    { name: 'me.prefs', body: { morning_dm: true } },
  ]);
  assert.equal(r.morning_dm, true);
  assert.equal((await import('../pages/profile/sample.js')).samplePrefs().prefs.morning_dm, true, 'restored');
  assert.equal(settingNow(MORNING_KEY, null), null, 'remembered once, then forgotten');
  /* a channel change that does not leave Off, or Off when the DM was already off, sends no prefs write */
  sent.length = 0;
  await saveChannel(applyChannels(off, types, { slack_dm: true }), types, 'email', true);
  await saveOff(sampleDelivery().catalog, { morning: false });
  await saveChannel(normalNotify(sampleDelivery().notify, types), types, 'slack_dm', true);
  assert.deepEqual(sent.map(s => s.name), ['me.delivery', 'me.delivery', 'me.prefs', 'me.delivery']);
  assert.deepEqual(sent[2].body, { morning_dm: false });
  /* the switch on the card */
  sent.length = 0;
  await saveMorning(true);
  assert.deepEqual(sent, [{ name: 'me.prefs', body: { morning_dm: true } }]);
  assert.ok(before);
  setWriter(null);
});
await ok('Off half saved: channels off, the morning DM write failed: the true state, not a revert', async () => {
  resetProfileSample();
  setWriter(async name => { if (name === 'me.prefs') throw new Error('prefs are down'); return { ok: true }; });
  const r = await saveOff(sampleDelivery().catalog, { morning: true });
  assert.equal(N.isOff(normalNotify(r.notify, sampleDelivery().catalog.types)), true, 'the answer says Off');
  assert.ok(/could not be switched off \(prefs are down\)/.test(r.partial), r.partial);
  /* a failed first write throws: nothing changed, the page reverts */
  setWriter(async () => { throw new Error('delivery is down'); });
  await assert.rejects(saveOff(sampleDelivery().catalog), /delivery is down/);
  setWriter(null);
});
await ok('Profile load reads the morning DM setting', async () => {
  resetProfileSample();
  const d = await page.load({ brand: null });
  assert.equal(d.morning, true);
  assert.ok(d.delivery && d.delivery.catalog);
});
await ok('a preset, a channel and a cell: the bodies the page builds are v5\'s', async () => {
  resetProfileSample();
  const types = sampleDelivery().catalog.types;
  const st = normalNotify(sampleDelivery().notify, types);
  assert.deepEqual(N.presetBody('everything'), { notify: { preset: 'everything' } });
  assert.deepEqual(N.channelBody(st, 'email', true), { notify: { channels: { slack_dm: true, email: true, push: false } } });
  const next = applyCell(st, types, 'outage', 'slack_dm', false);
  assert.deepEqual(N.cellBody(next, 'outage'), { notify: { preset: 'custom', types: { outage: { slack_dm: false, email: false, push: false } } } });
  const sent = [];
  setWriter(async (name, body) => { sent.push({ name, body }); return { ok: true }; });
  await saveChannel(st, types, 'email', true);
  assert.deepEqual(sent, [{ name: 'me.delivery', body: { notify: { channels: { slack_dm: true, email: true, push: false } } } }]);
  setWriter(null);
});

/* ---------- 3. saved columns ---------- */
await ok('saved column sets list and delete', () => {
  saveView('ads.meta.campaigns', { name: 'Spend first', cols: ['spend', 'roas'] });
  saveSetting('table:reports.weekly:cols', ['sales', 'spend', 'mer']);
  const fake = { 'table:ads.meta.campaigns:views': settingNow('table:ads.meta.campaigns:views', null), 'table:reports.weekly:cols': settingNow('table:reports.weekly:cols', null), theme: 'dark' };
  const rows = savedColumns(fake);
  assert.deepEqual(rows.map(r => [r.table, r.kind, r.name, r.columns]), [['ads.meta.campaigns', 'view', 'Spend first', 2], ['reports.weekly', 'cols', 'Columns picked', 3]]);
  for (const r of rows) deleteColumns(r);
  assert.equal(settingNow('table:ads.meta.campaigns:views', null), null);
  assert.equal(settingNow('table:reports.weekly:cols', null), null);
  assert.equal(tableName('ads.meta.campaigns'), 'Ads, meta, campaigns');
});

done('profile');
process.exit(process.exitCode || 0);
