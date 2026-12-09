// node test-dailychannels.mjs: the client daily's sales channels (dailychannels.js), the daily card's channel lines
// (clientpost.js dailyCard extra), the 5am DM's waiting line (colemorning.js) and the Morning report clients route.
import assert from 'node:assert/strict';
import { channelOf, dailyChannelsOf, extraChannels, groupChannels, sumDays, channelsSeen, channelLabel, savedDailyChannels } from './src/dailychannels.js';
import { waitingLine, clientWaiting, messageOf, V6_MORNING } from './src/colemorning.js';
import { handleMorningReport } from './src/morningreport.js';

let n = 0;
const ok = (name, fn) => Promise.resolve(fn()).then(() => { n++; }, e => { console.error('FAIL', name); throw e; });

await ok('sourceName to channel', () => {
  assert.equal(channelOf('web'), 'web');
  assert.equal(channelOf(''), 'web');
  assert.equal(channelOf('Amazon Marketplace'), 'amazon');
  assert.equal(channelOf('tiktok'), 'tiktok_shop');
  assert.equal(channelOf('TikTok Shop'), 'tiktok_shop');
  assert.equal(channelOf('whatnot'), 'whatnot');
  assert.equal(channelOf('pos'), 'pos');
  assert.equal(channelOf('shopify_draft_order'), 'draft');
  assert.equal(channelOf('1234567'), 'other');
  assert.equal(channelLabel('pos'), 'In person');
});

await ok('saved list: clean, null when never saved', () => {
  assert.equal(dailyChannelsOf(undefined), null);
  assert.deepEqual(dailyChannelsOf(['whatnot', 'walmart', 'amazon', 'amazon']), ['amazon', 'whatnot']);
  assert.deepEqual(dailyChannelsOf([]), []);
});

await ok('default keeps Bonk\'s Amazon line; a saved list is exact', () => {
  assert.deepEqual(extraChannels(null, { amazonNow: true }), ['amazon']);
  assert.deepEqual(extraChannels(null, { amazonNow: false }), []);
  assert.deepEqual(extraChannels([], { amazonNow: true }), [], 'saved empty = online store only, even with Amazon orders');
  assert.deepEqual(extraChannels(['tiktok_shop'], { amazonNow: true }), ['tiktok_shop']);
});

await ok('group by channel and day, then sum a window', () => {
  const g = groupChannels([
    { d: '2026-12-08', s: 'web', n: 10, sales: 900 },
    { d: '2026-12-08', s: 'whatnot', n: 2, sales: 150.5 },
    { d: '2026-12-07', s: 'whatnot', n: 1, sales: 40 },
    { d: '2026-12-08', s: 'pos', n: 1, sales: 25 },
    { d: '', s: 'web', n: 1, sales: 1 },
  ]);
  assert.deepEqual(g.whatnot['2026-12-08'], { sales: 150.5, orders: 2 });
  assert.deepEqual(sumDays(g.whatnot, '2026-12-01', '2026-12-08'), { sales: 190.5, orders: 3 });
  assert.deepEqual(sumDays(g.whatnot, '2026-12-08', '2026-12-08'), { sales: 150.5, orders: 2 });
  assert.deepEqual(sumDays(undefined, '2026-12-01', '2026-12-08'), { sales: 0, orders: 0 });
  assert.deepEqual(channelsSeen(g).sort(), ['pos', 'whatnot'], 'web is never a pickable extra');
});

await ok('saved list read from the rules doc; a broken read is null', async () => {
  const env = { DB: { prepare: () => ({ bind: () => ({ first: async () => ({ data_json: JSON.stringify({ daily_channels: ['whatnot', 'x'], mer_channels: ['amazon'] }) }) }) }) } };
  assert.deepEqual(await savedDailyChannels(env, 'brand_x'), ['whatnot']);
  const bad = { DB: { prepare: () => { throw new Error('no table'); } } };
  assert.equal(await savedDailyChannels(bad, 'brand_x'), null);
});

await ok('the daily card shows each channel on its own line', async () => {
  let dailyCard;
  try { ({ dailyCard } = await import('./src/clientpost.js')); } catch (e) { console.log('  (clientpost.js needs the resvg wasm module here, card check skipped:', e.code || e.message, ')'); return; }
  const m = dailyCard({ brand: 'Test Co', date: '2026-12-08', day: { sales: 1000, spend: 400, mer: 2.5 }, month: { ym: '2026-12', sales: 8000 }, extra: [{ id: 'whatnot', label: 'Whatnot', day: { sales: 120 }, month: { sales: 900 } }, { id: 'pos', label: 'In person', day: { sales: 0 }, month: { sales: 0 } }], scope: 'web' });
  assert.match(m.plain, /Whatnot/);
  assert.match(m.plain, /In person/);
  assert.match(m.plain, /Sales = online store/);
});

await ok('5am DM: the waiting line and its link come first', () => {
  assert.equal(waitingLine(0), '');
  assert.equal(waitingLine(1), '1 client daily is waiting for you');
  assert.equal(waitingLine(3), '3 client dailies are waiting for you');
  const msg = messageOf([{ name: 'A', has: true, sales: 100, spend: 50, mer: 2, scope: 'web', month: '2026-12', pace: null, look: null }], { y: '2026-12-08', monday: false, week: null, waiting: 2 });
  assert.ok(msg.text.startsWith('2 client dailies are waiting for you: <' + V6_MORNING + '|read and send them>'), msg.text.slice(0, 120));
  assert.equal(msg.blocks[0].text.text, '*2 client dailies are waiting for you: <' + V6_MORNING + '|read and send them>*');
  const none = messageOf([{ name: 'A', has: true, sales: 100, spend: 50, mer: 2, scope: 'web', month: '2026-12', pace: null, look: null }], { y: '2026-12-08', monday: false, week: null, waiting: 0 });
  assert.ok(!/waiting for you/.test(none.text));
  assert.equal(V6_MORNING, 'https://mobiuslocus.com/profit/v6/#/agency/all/morning/index');
});

await ok('5am DM: counts review-first client brands with no sent daily', async () => {
  const rows = [{ act_id: 'a', status: 'draft' }, { act_id: 'b', status: 'sent' }, { act_id: 'd', status: 'skipped' }];
  const env = { DB: { prepare: () => ({ bind: () => ({ all: async () => ({ results: rows }) }) }) } };
  const accts = [
    { act_id: 'a', brief_channel: 'C1', slack_channel: 'I1' },                      // a draft waits
    { act_id: 'b', brief_channel: 'C2', slack_channel: 'I2', review_first: 1 },     // sent
    { act_id: 'c', brief_channel: 'C3', slack_channel: 'I3', review_first: 1 },     // review first, not drafted yet: waits
    { act_id: 'd', brief_channel: 'C4', slack_channel: 'I4', review_first: 1 },     // report covers the day
    { act_id: 'e', brief_channel: 'C5', slack_channel: 'C5', review_first: 1 },     // internal only
    { act_id: 'f', slack_channel: 'I6', review_first: 1 },                          // no client channel
  ];
  assert.equal(await clientWaiting(env, accts, '2026-12-08'), 2);
  assert.equal(await clientWaiting(env, [], '2026-12-08'), 0);
});

await ok('morning report clients route: owner only, answers the dep', async () => {
  const json = (o, s = 200) => ({ status: s, body: o });
  const d = { centralDate: () => '2026-12-09', centralHour: () => 9, clientDailies: async () => ({ date: '2026-12-08', brands: [], waiting: 0 }) };
  const req = { method: 'GET' };
  const url = new URL('https://x/api/morning-report/clients');
  const r = await handleMorningReport(req, {}, url, '/api/morning-report/clients', true, d, json);
  assert.equal(r.status, 200);
  assert.equal(r.body.date, '2026-12-08');
  const no = await handleMorningReport(req, {}, url, '/api/morning-report/clients', false, d, json);
  assert.ok(no && no.status >= 400, 'not the owner = refused');
});

console.log(`test-dailychannels: ${n} checks passed`);
