/* Offline checks for each ad's own status (src/adstatus.js, audit 2026-12-06 group A line 10).
 * The root cause of "every ad shows Off inside a live ad set": ads.status was in the schema and nothing wrote it, so
 * the Ads > Meta tree got ad rows with no status and drew every one Off, with no switch. These checks prove the
 * column starts empty, the sync fills it from Meta's effective_status, a whole read archives what Meta no longer
 * lists, a read cut short does not, and a write from Locus moves the row at once.
 *   node test-adstatus.mjs      (from account-health/worker)
 */
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { syncAdStatus, adStatusAfterWrite, AD_LIVEISH } from './src/adstatus.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const db = new DatabaseSync(':memory:');
for (const st of fs.readFileSync(path.join(here, 'schema.sql'), 'utf8').replace(/--[^\n]*/g, '').split(/;\s*(?:\n|$)/)) { try { if (st.trim()) db.exec(st); } catch { /* re-applied ALTER */ } }
const bindSql = sql => sql.replace(/\?(\d+)/g, (_, n) => ':p' + n);
const vals = a => Object.fromEntries(a.map((v, i) => ['p' + (i + 1), v === undefined ? null : v]));
const env = { DB: { prepare(sql) { let args = []; const st = () => db.prepare(bindSql(sql)); return { bind(...a) { args = a; return this; },
  async first() { return st().get(vals(args)) || null; }, async all() { return { results: st().all(vals(args)) }; },
  async run() { const r = st().run(vals(args)); return { meta: { changes: r.changes } }; } }; } } };

const ACT = 'act_111';
db.exec(`INSERT INTO ads (act_id, ad_id, name, adset_id, campaign_id) VALUES ('${ACT}', 'a1', 'Holiday 1', 's1', 'c1'), ('${ACT}', 'a2', 'Holiday 2', 's1', 'c1'),
  ('${ACT}', 'a3', 'Old one', 's1', 'c1'), ('act_222', 'b1', 'Other brand', 's9', 'c9')`);
const statusOf = id => db.prepare(`SELECT status FROM ads WHERE ad_id = ?`).get(id).status;
let n = 0; const ok = (name, fn) => fn().then(() => { n++; console.log('ok  ', name); }).catch(e => { console.error('FAIL', name, '\n', e); process.exitCode = 1; });

await ok('the root cause: nothing had written ads.status, so every ad row had none', async () => {
  for (const id of ['a1', 'a2', 'a3']) assert.equal(statusOf(id), null);
});

await ok('a read cut short by the page cap writes what it saw and archives nothing', async () => {
  db.exec(`UPDATE ads SET status = 'ACTIVE' WHERE ad_id = 'a3'`);
  const r = await syncAdStatus(env, { act_id: ACT }, { maxPages: 1, now: () => '2026-12-06T10:00:00Z',
    first: async () => ({ data: [{ id: 'a1', effective_status: 'ACTIVE' }], paging: { next: 'https://graph/next' } }), next: async () => { throw new Error('not reached'); } });
  assert.equal(r.whole, false);
  assert.equal(statusOf('a1'), 'ACTIVE');
  assert.equal(statusOf('a3'), 'ACTIVE');
});

await ok('a whole read fills every ad from effective_status, pages through, archives what Meta no longer lists, never another brand', async () => {
  const seen = [];
  const r = await syncAdStatus(env, { act_id: ACT }, { now: () => '2026-12-06T16:00:00Z',
    first: async () => ({ data: [{ id: 'a1', effective_status: 'ACTIVE' }], paging: { next: 'p2' } }),
    next: async u => { seen.push(u); return { data: [{ id: 'a2', effective_status: 'ADSET_PAUSED' }, { id: 'zz', effective_status: 'ACTIVE' }] }; } });
  assert.deepEqual(seen, ['p2']);
  assert.equal(r.whole, true);
  assert.equal(statusOf('a1'), 'ACTIVE');
  assert.equal(statusOf('a2'), 'ADSET_PAUSED');
  assert.equal(statusOf('a3'), 'ARCHIVED');
  assert.equal(statusOf('b1'), null);
  assert.equal(db.prepare(`SELECT COUNT(*) n FROM ads WHERE ad_id = 'zz'`).get().n, 0);   // the sync never makes rows
});

await ok('a write from Locus moves the row at once (status and name)', async () => {
  await adStatusAfterWrite(env, 'a1', { status: 'PAUSED' });
  assert.equal(statusOf('a1'), 'PAUSED');
  await adStatusAfterWrite(env, 'a1', { name: 'Renamed' });
  assert.equal(db.prepare(`SELECT name FROM ads WHERE ad_id = 'a1'`).get().name, 'Renamed');
});

await ok('the read asks Meta for every status but archived and deleted', async () => {
  assert.ok(AD_LIVEISH.includes('ACTIVE') && AD_LIVEISH.includes('PAUSED') && AD_LIVEISH.includes('ADSET_PAUSED'));
  assert.ok(!AD_LIVEISH.includes('ARCHIVED') && !AD_LIVEISH.includes('DELETED'));
});

console.log(n + ' checks');
