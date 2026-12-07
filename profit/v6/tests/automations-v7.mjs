// node tests/automations-v7.mjs (from profit/v6). Agency > Automations in the new look (pages/automations): the live
// sentence matches the worker's word for word, the sample's templates and pick lists are the worker's, the editor
// offers only what the worker accepts and refuses what it refuses, the library joins saved rows and runs, the log keeps
// 50, the sample door answers each write, and the line shows only in the new look for the team.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { useFixtures, ok, done } from './_fixtures.mjs';
import { WRITES } from '../write.js';
import { menuFor } from '../menu.js';
import * as W from '../../../account-health/worker/src/automations.js';
import { sentenceOf, whoLine, lastRunOf, logRows, libraryGroups, answerLine, editable, saveBody, whenFor, everyId, everyFrom, doChoices, whoChoices, whoId, whoFrom, problemOf, blank, readyGroups, ALREADY_RUNS } from '../pages/automations/model.js';
import { SAMPLE_TEMPLATES, SAMPLE_OPTIONS, SAMPLE_MODES } from '../pages/automations/sample-data.js';
import { sampleAutomations, sampleWrite, resetSample } from '../pages/automations/sample.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
await useFixtures();
/* the worker's words name the product; the sample copy writes it {app} and fills it from config.js, so the two match
   only while config.js names the same product the worker does */
const named = o => o;

/* a spread of automations every trigger, check, action and listener touches */
const SPREAD = [
  ...Object.keys(W.TRIGGERS).map(type => ({ when: whenFor(type), tell: { who: [{ kind: 'me' }] } })),
  { when: { type: 'schedule', every: 'week', day: 'thu', hour: 15 }, do: [{ type: 'task', text: 'Plan sends', due_days: 0 }, { type: 'draft_report', period: 'monthly' }], tell: { who: [] } },
  { when: { type: 'schedule', every: 'month', hour: 0 }, tell: { who: [{ kind: 'team' }, { kind: 'role', role: 'maker' }, { kind: 'person', email: 'pat@example.com' }] } },
  { when: { type: 'metric', metric: 'spend', window: 'yesterday', compare: 'above', line: 1250 }, if: [{ type: 'days', value: 'weekend' }], do: [{ type: 'propose', change: 'budget' }], tell: { who: [{ kind: 'clients' }, { kind: 'me' }] } },
  { when: { type: 'metric', metric: 'roas', window: 'last7', compare: 'below', line: 2.5 }, do: [{ type: 'stop_spend', change: 'off' }], tell: { who: [{ kind: 'role', role: 'buyer' }] } },
  { when: { type: 'card_stale', status: 'review', days: 1 }, if: [{ type: 'title_has', value: 'holiday' }, { type: 'days', value: 'weekdays' }], do: [{ type: 'ai_check' }, { type: 'task', text: 'Look', due_days: 1 }], tell: { who: [{ kind: 'role', role: 'reviewer' }] }, brand: 'brand_northlake_golf' },
];

await ok('the live sentence is the worker\'s, word for word, on every template and the spread', () => {
  for (const t of W.gallery().filter(x => x.ready)) assert.deepEqual(sentenceOf(t.automation), W.sentence(t.automation), t.key);
  for (const raw of SPREAD) {
    const a = W.cleanAutomation(raw, { owner: true }).automation;
    assert.ok(a, JSON.stringify(raw));
    assert.deepEqual(sentenceOf(a, { brandName: 'Northlake Golf' }), W.sentence(a, { brandName: 'Northlake Golf' }));
  }
});
await ok('the sample templates, pick lists and modes are the worker\'s own', () => {
  assert.deepEqual(SAMPLE_TEMPLATES, named(W.gallery()));
  assert.deepEqual(SAMPLE_OPTIONS, named(W.OPTIONS));
  assert.deepEqual(SAMPLE_MODES, named(W.MODES));
});
await ok('every trigger default is one the worker keeps as it is', () => {
  for (const type of Object.keys(W.TRIGGERS)) {
    const a = W.cleanAutomation({ when: whenFor(type), tell: { who: [{ kind: 'me' }] } }).automation;
    assert.deepEqual(a.when, whenFor(type), type);
  }
  assert.deepEqual(whenFor('plan_missing', { hour: 9 }), { type: 'plan_missing', hour: 9 }, 'an hour carries over');
  assert.equal(everyId({ every: 'week', day: 'fri' }), 'week:fri');
  assert.deepEqual(everyFrom('week:fri'), { every: 'week', day: 'fri' });
  assert.ok(W.OPTIONS['when.every'].some(o => o.id === everyId({ every: 'week', day: 'fri' })));
});
await ok('the editor offers only what the worker accepts', () => {
  const card = doChoices(W.OPTIONS, { when: { type: 'card_status' } }), sched = doChoices(W.OPTIONS, { when: { type: 'schedule' } });
  assert.ok(!card.some(o => o.value === 'stop_spend'), 'stop spend does not run in this version, so it is not offered');
  assert.equal(card.find(o => o.value === 'ai_check').disabled, false);
  assert.equal(sched.find(o => o.value === 'ai_check').disabled, true, 'the AI checker needs a card trigger');
  for (const o of card) assert.ok(W.ACTIONS[o.value], o.value);
  assert.ok(!whoChoices(W.OPTIONS).some(o => o.value === 'clients'), 'a client only for the owner');
  assert.ok(whoChoices(W.OPTIONS, { clients: true }).some(o => o.value === 'clients'));
  for (const o of whoChoices(W.OPTIONS, { clients: true })) {
    const p = whoFrom(o.value, 'pat@example.com');
    assert.equal(whoId(p), o.value);
    assert.equal(W.cleanAutomation({ when: { type: 'plan_missing' }, tell: { who: [p] } }).automation.tell.who.length, 1, o.value);
  }
});
await ok('the editor refuses what the worker refuses, and saves what it saves', () => {
  const cases = [
    blank(), { ...blank(), tell: { who: [] } }, { ...blank(), do: [{ type: 'task', text: ' ' }] }, { ...blank(), when: whenFor('schedule'), do: [{ type: 'ai_check' }] },
    { ...blank(), when: { type: 'metric', metric: 'mer', window: 'last7', compare: 'below', line: 'abc' } }, { ...blank(), when: { type: 'metric', metric: 'mer', window: 'last7', compare: 'below', line: '2.4' } },
    { ...blank(), tell: { who: [{ kind: 'person', email: 'nope' }] } }, { ...blank(), tell: { who: [{ kind: 'person', email: 'pat@example.com' }] } },
    ...SPREAD.map(x => ({ ...blank(), ...x, tell: { text: '', ...x.tell } })),
  ];
  for (const c of cases) {
    const mine = problemOf(c), theirs = W.cleanAutomation(saveBody(editable(c)), { owner: true });
    /* the worker drops a bad email quietly and then may have nobody to tell: the page asks for the email instead */
    if (mine && !theirs.error) assert.match(mine, /email/, JSON.stringify(c)); else assert.equal(!!mine, !!theirs.error, JSON.stringify(c) + ' ' + mine + ' / ' + theirs.error);
  }
});
await ok('an editable copy keeps the four parts and saves them back as they were', () => {
  const a = { id: 'au_1', template: 'x', brand: 'brand_northlake_golf', state: 'on', when: { type: 'card_status', status: 'review' }, if: [], do: [{ type: 'stop_spend', change: 'off', note: '' }], tell: { who: [{ kind: 'me' }], text: 'Look' }, sentence: {}, notes: [] };
  const e = editable(a);
  assert.deepEqual(e.do, a.do, 'a saved stop spend stays (it is only never offered)');
  e.do.push({ type: 'task' }); assert.equal(a.do.length, 1, 'a copy, not the row');
  assert.deepEqual(Object.keys(saveBody(editable(a))).sort(), ['brand', 'do', 'id', 'if', 'state', 'tell', 'template', 'when']);
  assert.equal(saveBody(editable(a), 'paused').state, 'paused');
  assert.equal(editable({}).state, 'draft');
});
await ok('who hears it, in words', () => {
  assert.equal(whoLine({ tell: { who: [{ kind: 'role', role: 'buyer' }, { kind: 'me' }] } }), 'The buyer and me');
  assert.equal(whoLine({ tell: { who: [{ kind: 'team' }, { kind: 'role', role: 'owner' }, { kind: 'person', email: 'pat@example.com' }] } }), 'The whole team, the brand owner and pat@example.com');
  assert.equal(whoLine({ tell: { who: [] } }), 'Nobody is told');
});
await ok('the library: groups by what they watch, a saved row joins its template, a not ready one has no switch', () => {
  resetSample();
  const d = sampleAutomations();
  const g = libraryGroups(d.templates, d.automations, d.runs);
  assert.deepEqual(g.map(x => x.title), ['Ads', 'Production cards', 'Reports', 'Plans and syncs', 'Email and texts']);
  assert.equal(g.reduce((n, x) => n + x.rows.length, 0), W.TEMPLATES.length, 'every template once');
  const rows = g.flatMap(x => x.rows);
  const ready = rows.find(r => r.key === 'ready_not_loaded');
  assert.equal(ready.on, true); assert.equal(ready.saved.id, 'au_s2'); assert.equal(ready.who, 'The buyer');
  assert.equal(ready.last.word, 'Done');
  const wait = rows.find(r => r.key === 'zero_spend');
  assert.equal(wait.ready, false); assert.match(wait.waits, /^Not ready yet\. It waits for/); assert.equal(wait.saved, null);
  for (const x of g) assert.ok(x.rows.findIndex(r => !r.ready) === -1 || x.rows.slice(x.rows.findIndex(r => !r.ready)).every(r => !r.ready), 'ready first in ' + x.title);
});
await ok('the log keeps the last 50 with names; the last run line', () => {
  const runs = Array.from({ length: 60 }, (_, i) => ({ id: 'r' + i, automation_id: i % 2 ? 'a1' : 'gone', started_at: new Date(Date.UTC(2026, 11, 6, 12) - i * 36e5).toISOString(), result: i % 3 ? 'done' : 'skipped', why: 'Told you in the bell' }));
  const rows = logRows(runs, [{ id: 'a1', name: 'Plan missing' }]);
  assert.equal(rows.length, 50);
  assert.equal(rows[0].name, 'A removed automation'); assert.equal(rows[1].name, 'Plan missing');
  assert.equal(rows[0].word, 'Nothing to do'); assert.equal(rows[1].word, 'Done');
  assert.equal(lastRunOf({ id: 'a1' }, runs).at, runs[1].started_at, 'newest first');
  assert.equal(lastRunOf({ id: 'zz', last_run_at: '2026-12-01T10:00:00Z', last_status: 'skipped: nothing matched' }, runs).did, 'nothing matched');
  assert.equal(lastRunOf({ id: 'zz' }, runs), null);
});
await ok('the answer line', () => {
  /* audit 12-06: never "Nothing runs yet" while reports, dailies and meeting wrap-ups run on their own */
  assert.match(answerLine({ power: false, automations: [] }), /The jobs below run anyway/);
  assert.doesNotMatch(answerLine({ power: false, automations: [] }), /Nothing runs/);
  assert.equal(answerLine({ power: false, automations: [{ state: 'on' }, { state: 'paused' }] }), '1 automation is on, waiting for the workspace switch.');
  assert.equal(answerLine({ power: true, automations: [{ state: 'on' }, { state: 'on' }] }), '2 automations are on and running every hour.');
});
await ok('the sample door: power, switch a template on, save, try, draft, remove', async () => {
  resetSample();
  assert.equal((await sampleWrite('auto.power', { on: true })).power, true);
  assert.equal(sampleAutomations().power, true);
  const t = await sampleWrite('auto.save', { template: 'unsent_noon', state: 'on' });
  assert.equal(t.automation.state, 'on'); assert.equal(t.automation.when.type, 'report_unsent');
  assert.ok(sampleAutomations().templates.find(x => x.key === 'unsent_noon').on);
  await assert.rejects(sampleWrite('auto.save', { ...blank(), do: [{ type: 'task', text: '' }] }), /Write what the task says/);
  const tried = await sampleWrite('auto.test', { automation: saveBody(blank()) });
  assert.match(tried.note, /Nothing was sent, saved or changed/);
  const before = sampleAutomations().automations.length;
  const dr = await sampleWrite('auto.draft', { text: 'When a Northlake card sits in Ready for 3 days, tell the buyer' });
  assert.equal(dr.saved, false); assert.deepEqual(dr.draft.when, { type: 'card_stale', status: 'ready', days: 3 }); assert.equal(dr.draft.brand, 'brand_northlake_golf');
  assert.deepEqual(dr.draft.tell.who, [{ kind: 'role', role: 'buyer' }]);
  assert.equal(sampleAutomations().automations.length, before, 'a draft is never saved');
  await assert.rejects(sampleWrite('auto.draft', { text: 'ai off, please draft this one' }), e => e.status === 429 && /Build it by hand/.test(e.message));
  await sampleWrite('auto.delete', { id: t.automation.id });
  assert.equal(sampleAutomations().automations.length, before - 1);
  assert.equal(sampleAutomations({ empty: true }).automations.length, 0);
  resetSample();
});
await ok('the writes are named in write.js and go to the automations routes', () => {
  assert.deepEqual(['auto.save', 'auto.delete', 'auto.power', 'auto.test', 'auto.draft'].map(n => [WRITES[n].method, WRITES[n].path]),
    [['PUT', '/api/automations'], ['DELETE', '/api/automations?id=:id'], ['POST', '/api/automations/power'], ['POST', '/api/automations/test'], ['POST', '/api/automations/draft']]);
  const page = src('pages/automations/index.js');
  for (const n of ['auto.save', 'auto.delete', 'auto.power', 'auto.test', 'auto.draft']) assert.ok(page.includes(`'${n}'`), n);
  const worker = fs.readFileSync(path.join(ROOT, '../../account-health/worker/src/automations.js'), 'utf8');
  assert.match(worker, /path === '\/api\/automations\/draft' && m === 'POST'/);
});
await ok('the line: the new look only, the team and the owner, never a client', () => {
  const lines = (view, role) => menuFor(view, role).flatMap(g => g.lines.map(l => l.id));
  assert.ok(!lines('agency', 'owner').includes('automations'), 'not in the old look');
  globalThis.location = { search: '?v7=1', hash: '#/', pathname: '/', href: 'http://x/?v7=1' };
  try {
    assert.ok(lines('agency', 'owner').includes('automations'));
    assert.ok(lines('agency', 'team').includes('automations'));
    assert.ok(!lines('brand', 'client').includes('automations'));
  } finally { delete globalThis.location; }
  assert.match(src('router.js'), /BUILT\.add\('automations\/index'\)/);
});
await ok('ember is the builder\'s alone: one yes button, one AI card, ink switches', () => {
  const page = src('pages/automations/index.js'), css = src('pages/automations/auto7-css.js');
  assert.equal((page.match(/kind: 'yes'/g) || []).length, 1, 'one ember button');
  assert.equal((page.match(/ai: true/g) || []).length, 1, 'one AI card');
  assert.ok(!/--ember/.test(css), 'the page CSS never paints ember');
});

await ok('audit 12-06: only ready templates show, the jobs that run anyway are listed, Data only drops the builder, plain sentences', () => {
  const g = readyGroups([{ id: 'a', rows: [{ ready: true }, { ready: false }] }, { id: 'b', rows: [{ ready: false }] }]);
  assert.deepEqual(g.map(x => [x.id, x.rows.length]), [['a', 1]], 'not-ready rows and empty groups are left out');
  assert.ok(ALREADY_RUNS.length >= 3 && ALREADY_RUNS.every(x => x.what && x.when));
  assert.ok(!/each in their own way/.test(JSON.stringify(W.gallery())), 'no "each in their own way"');
  const page = src('pages/automations/index.js');
  assert.match(page, /dataOnly \? null : builder\(env\)/, 'Data only = no AI builder');
  assert.ok(!/fifth of a cent/.test(page));
});

done('automations-v7');
