// node test-testcopy.mjs: the test copy's outbound guard (src/testcopy.js). Nothing may leave a test copy.
import assert from 'node:assert/strict';
import { heldReason, testCopyGuard, isTestCopy, heldCalls, _resetTestCopy } from './src/testcopy.js';

let pass = 0;
const t = async (name, fn) => { try { await fn(); pass++; console.log('ok ' + name); } catch (e) { console.log('FAIL ' + name + '\n  ' + e.message); process.exitCode = 1; } };

await t('sends are held whatever the method; reads and own test workers go out', () => {
  assert.ok(heldReason('https://slack.com/api/chat.postMessage', 'POST'));
  assert.ok(heldReason('https://slack.com/api/chat.postMessage?channel=C1&text=hi', 'GET'), 'Slack sends on a GET too');
  assert.ok(heldReason('https://hooks.slack.com/services/T1/B2/x', 'POST'));
  assert.ok(heldReason('https://discord.com/api/channels/1/messages', 'POST'));
  assert.ok(heldReason('https://api.stripe.com/v1/invoices', 'GET'));
  assert.ok(heldReason('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', 'POST'));
  assert.ok(heldReason('https://graph.facebook.com/v23.0/123', 'POST'), 'a Meta write');
  assert.ok(heldReason('https://graph.facebook.com/v23.0/123?method=post&status=PAUSED', 'GET'), 'a Meta write sent as a GET');
  assert.ok(heldReason('https://googleads.googleapis.com/v25/customers/1/campaigns:mutate', 'POST'));
  assert.ok(heldReason('https://a.klaviyo.com/api/campaign-send-jobs/', 'POST'));
  assert.equal(heldReason('https://graph.facebook.com/v23.0/act_1/insights', 'GET'), '');
  assert.equal(heldReason('https://api.anthropic.com/v1/messages', 'POST'), '');
  assert.equal(heldReason('https://mobius-profit-staging.mobius-digital.workers.dev/api/x', 'POST'), '');
  assert.ok(heldReason('https://mobius-profit.mobius-digital.workers.dev/api/x', 'POST'), 'production workers are not ours to write to');
});

await t('off unless LOCUS_ENV is test', async () => {
  _resetTestCopy();
  const real = globalThis.fetch;
  testCopyGuard({ LOCUS_ENV: 'production' });
  testCopyGuard({});
  assert.equal(globalThis.fetch, real);
  assert.equal(isTestCopy({ LOCUS_ENV: 'test' }), true);
  assert.equal(isTestCopy({}), false);
});

await t('on the test copy a send answers held and lands in the outbox, a read goes out', async () => {
  _resetTestCopy();
  const calls = [], rows = [];
  globalThis.fetch = async (u) => { calls.push(String(u)); return new Response('{"ok":true}'); };
  const db = { prepare: sql => ({ bind: (...a) => ({ run: async () => { if (/INSERT/.test(sql)) rows.push(a); }, all: async () => ({ results: rows.map(a => ({ at: a[0], verb: a[1], host: a[2], path: a[3], why: a[4] })) }) }), run: async () => {} }) };
  const env = { LOCUS_ENV: 'test', DB: db };
  testCopyGuard(env);
  const r = await fetch('https://slack.com/api/chat.postMessage', { method: 'POST', body: '{"text":"hi"}' });
  const j = await r.json();
  assert.equal(j.held, true); assert.equal(j.ok, true);
  assert.equal(calls.length, 0, 'nothing went out');
  await new Promise(r => setTimeout(r, 10));
  assert.equal(rows.length, 1);
  assert.equal(rows[0][2], 'slack.com');
  assert.ok(!String(rows[0][3]).includes('?'), 'no query kept');
  await fetch('https://graph.facebook.com/v23.0/act_1/insights');
  assert.equal(calls.length, 1, 'the read went out');
  const held = await heldCalls(env);
  assert.equal(held[0].host, 'slack.com');
  _resetTestCopy();
});

console.log(`\n${pass} test copy checks passed`);
