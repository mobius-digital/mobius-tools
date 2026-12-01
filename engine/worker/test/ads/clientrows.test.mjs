/* The change log for a client (ads/clientrows.js, used by ads/changes.js listActivities): only changes with a client
   line, never an undone write or its "Undone:" row, never a dismissed row, actor "Our team", no team notes. The same
   answer as account-health brandguard.js clientActivities on the same rows.
   Run: node --test "engine/worker/test/ads/clientrows.test.mjs" */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clientActivities } from '../../src/ads/clientrows.js';
import { listActivities } from '../../src/ads/changes.js';
import { clientActivities as guardRows } from '../../../../account-health/worker/src/brandguard.js';

const LOG = [
  { id: 'manual:1', act_id: 'brand_alpha', event_time: '2026-11-27T15:00:00Z', event_type: 'locus_write', actor: 'pat@example.com', summary: 'Budget: $200/day to $260/day', reason: 'Cole said push it', suggested_reason: 'raise', note: 'Write mw_aa1.', confirmed: 1, manual: 1, client_why: 'Sales ran ahead of the goal, so we raised the budget.', extra_json: '{"by":"pat"}', object_id: '111', category: 'budget' },
  { id: 'manual:2', act_id: 'brand_alpha', event_time: '2026-11-27T16:00:00Z', event_type: 'locus_write', actor: 'sam@example.com', summary: 'Budget: $100/day to $150/day', reason: 'test', note: 'Write mw_bb2.', confirmed: 1, manual: 1, client_why: 'More budget on the winner.', object_id: '222', category: 'budget' },
  { id: 'manual:3', act_id: 'brand_alpha', event_time: '2026-11-27T16:30:00Z', event_type: 'locus_write', actor: 'sam@example.com', summary: 'Undone: Budget: $100/day to $150/day', note: 'Undo of mw_bb2.', confirmed: 1, manual: 1, client_why: 'We put it back.', object_id: '222', category: 'other' },
  { id: 'manual:4', act_id: 'brand_alpha', event_time: '2026-11-27T17:00:00Z', event_type: 'strategist_write', actor: 'Strategist', summary: 'New ad', reason: 'internal', note: 'Write mw_cc3.', confirmed: 1, manual: 1, client_why: null, object_id: '333', category: 'new_creative' },
  { id: 'm5', act_id: 'brand_alpha', event_time: '2026-11-27T18:00:00Z', actor: 'Pat Doyle', summary: 'Turned off ad', confirmed: -1, manual: 0, client_why: 'This ad stopped selling.', object_id: '444', category: 'ad_paused' },
  { id: 'm6', act_id: 'brand_alpha', event_time: '2026-11-27T19:00:00Z', actor: 'Meta', summary: 'Ad delivered', confirmed: 0, manual: 0, client_why: null, object_id: '555', category: 'other' },
];
const ctxOf = kind => ({ caller: { kind }, scope: { brand: 'brand_alpha' }, db: { all: async () => LOG.map(r => ({ ...r })) } });
const input = { query: { from: '2026-11-27', to: '2026-11-28' } };

test('clientActivities: only the change made for the client, said by "Our team", no team words', () => {
  const rows = clientActivities(LOG);
  assert.deepEqual(rows.map(r => r.id), ['manual:1']);
  const [r] = rows;
  assert.equal(r.actor, 'Our team'); assert.equal(r.reason, r.client_why);
  for (const k of ['note', 'suggested_reason', 'extra_json']) assert.equal(r[k], null, k);
  assert.ok(!JSON.stringify(rows).includes('@example.com') && !JSON.stringify(rows).includes('Cole said'));
});

test('the engine and account-health brandguard answer a client the same rows', () => {
  assert.deepEqual(clientActivities(LOG), guardRows(LOG));
});

test('GET /ah/api/activities: a client gets the client list, the team gets every row', async () => {
  const c = await listActivities(ctxOf('client'), input);
  assert.deepEqual(c.rows.map(r => [r.id, r.actor, r.note]), [['manual:1', 'Our team', null]]);
  const t = await listActivities(ctxOf('owner'), input);
  assert.equal(t.rows.length, LOG.length);
  assert.ok(t.rows.some(r => r.actor === 'pat@example.com'));
});
