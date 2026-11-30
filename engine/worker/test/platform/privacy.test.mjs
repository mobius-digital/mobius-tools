/* The privacy line (platform/privacy.js): brand data is shared with everyone on the brand, the agency's own business
   is agency only. Each class by audience, the route paths, brand data surviving for a client, the audience being one
   word per class, and the engine door: a ported answer and a forwarded one, for the owner, a teammate, a limited
   teammate, a view only teammate and a client. Made-up brands and values. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PRIVATE, redact, audienceOf, hiddenFor, redactText, askAudience, mentionsPrivate, mayHold } from '../../src/platform/privacy.js';
import { makeEnv, asCaller, call, useGroup, NORTH } from '../../src/platform/testkit/index.mjs';

const C = { pay: 'CANARY_PAY_11', fee: 'CANARY_FEE_22', note: 'CANARY_NOTE_33', rate: 'CANARY_RATE_44' };
const sample = () => ({
  act_id: NORTH,
  brand: { margin_pct: 0.6, margin: 0.6, cost_rules: [{ name: 'Shipping', pct: 0.08, cost: 3 }], open_rate: 0.4, rate: 0.03 },
  people: [{ name: 'A Person', team_cost: C.pay, per_hour: C.pay, hourly_rate: C.pay, hours: 20 }],
  client: { retainer: C.fee, billing_day: C.fee, agency_fee: C.fee, name: 'North Kites' },
  notes: [{ title: 'x', internal_notes: C.note, team_notes: C.note, notes_internal: C.note }],
  creators: [{ handle: 'k', payouts_owed: C.rate, creator_rate: C.rate, rate_per_video: C.rate, videos: 3 }],
});
const text = v => JSON.stringify(v);
const hasAll = (s, ks) => ks.every(k => s.includes(C[k])), hasNone = (s, ks) => ks.every(k => !s.includes(C[k]));

test('the audience of a caller: owner, team, else client', () => {
  assert.equal(audienceOf({ kind: 'owner' }), 'owner');
  assert.equal(audienceOf({ kind: 'team' }), 'team');
  for (const k of ['client', 'nobody', undefined]) assert.equal(audienceOf({ kind: k }), 'client');
  assert.equal(audienceOf('team'), 'team');
  assert.equal(audienceOf(null), 'client');
});

test('each class by audience', () => {
  const s = sample();
  assert.deepEqual(redact(s, 'owner'), s, 'the owner gets it as it is');
  const t = text(redact(s, 'team')), c = text(redact(s, 'client'));
  assert.ok(hasNone(t, ['pay', 'fee']) && hasAll(t, ['note', 'rate']), 'team: no pay or fees, notes and rates kept');
  assert.ok(hasNone(c, ['pay', 'fee', 'note', 'rate']), 'client: none of the four');
  assert.deepEqual(hiddenFor('owner'), []);
  assert.deepEqual(hiddenFor('team').sort(), ['fees_margin', 'pay']);
  assert.deepEqual(hiddenFor('client').sort(), ['creator_rates', 'fees_margin', 'internal_notes', 'pay']);
});

test('brand data survives for a client: margin, cost, rate, open rate, hours, videos', () => {
  const c = redact(sample(), 'client');
  assert.deepEqual(c.brand, sample().brand);
  assert.equal(c.people[0].hours, 20);
  assert.equal(c.creators[0].videos, 3);
  assert.equal(c.client.name, 'North Kites');
});

test('nothing is changed in place', () => {
  const s = sample(), before = text(s);
  redact(s, 'client', { route: '/api/agency/economics' });
  assert.equal(text(s), before);
});

test('route paths: ambiguous fields go only on the route named', () => {
  const econ = { rows: [{ brand: 'x', revenue: 900, margin: 400, hours: 3 }], totals: { revenue: 900, margin: 400 } };
  const t = redact(econ, 'team', { route: '/ah/api/agency/economics' });
  assert.deepEqual(t, { rows: [{ brand: 'x', hours: 3 }], totals: {} });
  assert.deepEqual(redact(econ, 'team', { route: '/api/brand/numbers' }), econ, 'the same names elsewhere are brand data');
  assert.deepEqual(redact(econ, 'owner', { route: '/api/agency/economics' }), econ);
  const war = { war: { notes: C.note, goals: [] } };
  assert.equal(redact(war, 'client', { route: '/pw/api/season/war' }).war.notes, undefined);
  assert.equal(redact(war, 'team', { route: '/pw/api/season/war' }).war.notes, C.note);
});

test('making a class owner only is one word, and the line follows', () => {
  const was = PRIVATE.internal_notes.audience;
  try {
    PRIVATE.internal_notes.audience = 'owner';
    assert.ok(!text(redact(sample(), 'team')).includes(C.note));
  } finally { PRIVATE.internal_notes.audience = was; }
  assert.ok(text(redact(sample(), 'team')).includes(C.note));
});

test('the AI door: tool text that is JSON is held to the line, words are left alone', () => {
  assert.ok(!redactText(text(sample()), 'team').includes(C.fee));
  assert.equal(redactText('no json here', 'client'), 'no json here');
  assert.equal(askAudience({ who: 'owner@example.com' }, 'owner@example.com'), 'owner');
  assert.equal(askAudience({ who: 'person@example.com' }, 'owner@example.com'), 'team');
  assert.equal(askAudience({ client: {} }, 'owner@example.com'), 'client');
});

/* The engine door: a made-up group with one ported route and one forwarded route. */
const group = { name: 'privprobe', queries: {}, routes: [
  { method: 'GET', path: '/pw/api/privprobe/ported', access: { team: true, client: true, brand: 'opt' }, input: { query: { act: 'brand?' } },
    handler: async () => sample(), doc: 'Canaries in every private class.', source: { old: 'pw', file: 'test/platform/privacy.test.mjs', engine: 'new' } },
  { method: 'GET', path: '/pw/api/privprobe/fwd', access: { team: true, client: true, brand: 'opt' }, input: null, handler: 'forward',
    doc: 'A forwarded read with canaries.', source: { old: 'pw', file: 'test/platform/privacy.test.mjs', engine: 'forward', why: 'a test forward' } },
] };
useGroup(group);
const env = () => makeEnv({ old: { 'GET /api/privprobe/fwd': () => sample() } });
const WHO = { owner: ['pay', 'fee', 'note', 'rate'], team: ['note', 'rate'], limited: ['note', 'rate'], viewer: ['note', 'rate'], client: [] };

for (const path of ['/pw/api/privprobe/ported', '/pw/api/privprobe/fwd']) {
  for (const [who, keeps] of Object.entries(WHO)) {
    test(`${path}: ${who} gets only what their audience may have`, async () => {
      const r = await call(env(), 'GET', `${path}?act=${NORTH}`, { token: asCaller(who) });
      assert.equal(r.status, 200, r.text);
      if (path.endsWith('fwd')) assert.ok(r.forwarded, 'the old worker answered');
      const all = ['pay', 'fee', 'note', 'rate'];
      assert.ok(hasAll(r.text, keeps), `${who} lost something: ${r.text}`);
      assert.ok(hasNone(r.text, all.filter(k => !keeps.includes(k))), `${who} got too much: ${r.text}`);
      assert.match(r.text, /margin_pct/, 'brand data survives');
    });
  }
}

test('a forwarded answer that is not JSON passes as it is', async () => {
  const e = makeEnv({ old: { 'GET /api/privprobe/fwd': () => new Response('retainer,team_cost', { headers: { 'Content-Type': 'text/csv' } }) } });
  const r = await call(e, 'GET', `/pw/api/privprobe/fwd?act=${NORTH}`, { token: asCaller('team') });
  assert.equal(r.text, 'retainer,team_cost');
});

test('a Slack question: the owner by Slack id, a client channel is a client, anyone else is a teammate', () => {
  const S = user => ({ surface: 'slack', ev: { user } });
  assert.equal(askAudience(S('U_OWNER'), 'owner@example.com', { ownerSlack: 'U_OWNER' }), 'owner');
  assert.equal(askAudience(S('U_MATE'), 'owner@example.com', { ownerSlack: 'U_OWNER' }), 'team');
  assert.equal(askAudience(S('U_OWNER'), 'owner@example.com', { ownerSlack: 'U_OWNER', clientChannel: true }), 'client');
  assert.equal(askAudience(S('U_MATE'), 'owner@example.com', {}), 'team', 'an unknown Slack id is never the owner');
  assert.equal(askAudience({ who: 'admin' }, 'owner@example.com'), 'owner');
});

test('a query naming an agency-only field is caught, an alias does not hide it', () => {
  assert.equal(mentionsPrivate('SELECT retainer AS r FROM brand_accounts', 'team'), true);
  assert.equal(mentionsPrivate('select RETAINER from x', 'client'), true);
  assert.equal(mentionsPrivate('SELECT spend, sales FROM tw_daily', 'team'), false);
  assert.equal(mentionsPrivate('SELECT retainers_seen FROM x', 'team'), false, 'a longer name is not the field');
  assert.equal(mentionsPrivate('SELECT retainer FROM x', 'owner'), false);
  assert.equal(mentionsPrivate('SELECT internal_notes FROM x', 'team'), false, 'notes stay with the team');
  assert.equal(mentionsPrivate('SELECT internal_notes FROM x', 'client'), true);
});

test('mayHold: only an answer that names a hidden field (or a route with path rules) is parsed', () => {
  assert.equal(mayHold('{"rows":[{"spend":1}]}', 'team'), false);
  assert.equal(mayHold('{"retainer":5000}', 'team'), true);
  assert.equal(mayHold('{"rows":[]}', 'team', '/api/agency/economics'), true);
  assert.equal(mayHold('{"retainer":5000}', 'owner'), false);
});
