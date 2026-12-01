// node tests/production.mjs (from profit/v6). Creative > Production: a Ready card loads into Meta and lands in Live
// only on the worker's word, a partial load stays in Ready, a 200 answer with { error } throws the server's words,
// Load waits for a Check of the same body, the counts read the server's late and needs_client, the client side
// has no write and no owner names, and every write is a write.js name on the list.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { useFixtures, ok, done, NL } from './_fixtures.mjs';
import { setWriter, WRITES } from '../write.js';
import { isSample } from '../data.js';
import { boardFor, send } from '../pages/creative/reads.js';
import { sampleWrite, sampleBoard, resetSample } from '../pages/creative/sample.js';
import { createLoad, cardOutcome, counts, shown, isLate, canWrite, clientLists, boardColumns, briefLines, dueThisWeek, MAX_GO } from '../pages/creative/model.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
await useFixtures();
assert.ok(isSample(), 'the tests run in the sample world');

let sent = [];
const spy = async (name, body) => { sent.push({ name, body: JSON.parse(JSON.stringify(body)) }); return sampleWrite(name, body); };
const fresh = () => { resetSample(); sent = []; setWriter(spy); };
const where = async id => { const b = await boardFor(NL, { fresh: true }); return (b.data.cards.find(c => c.id === id) || {}).board; };

await ok('Done when: prep, check and load every approved ad of the Ready card; the worker says Live and the board shows it', async () => {
  fresh();
  assert.equal(await where('card_424'), 'ready');
  const P = await send('launch.prep', { act: NL, card_id: 'card_424' });
  const L = createLoad({ act: NL, cardId: 'card_424', prep: P, send });
  assert.equal(L.picked.size, 3, 'all three approved ads are ticked');
  assert.equal(L.step(), 'check');
  await L.check();
  assert.equal(L.step(), 'load');
  const r = await L.load();
  assert.equal(r.card.to, 'live');
  assert.deepEqual(cardOutcome(r), { to: 'live', why: null });
  assert.equal(await where('card_424'), 'live');
  assert.deepEqual(sent.map(s => s.name), ['launch.prep', 'launch.preview', 'launch.create']);
  assert.deepEqual(sent[1].body, sent[2].body, 'the Load body is the checked body');
  assert.deepEqual(Object.keys(sent[2].body).sort(), ['act', 'ads', 'adset', 'card_id', 'cta']);
  assert.deepEqual(Object.keys(sent[2].body.ads[0]).sort(), ['file_id', 'link', 'name']);
  assert.ok(/^\d{7}$/.test(sent[2].body.adset), 'sample ad set ids are short');
  assert.ok(!sent.some(s => s.name === 'prod.move'), 'the page never moves a card to Live itself');
});
await ok('a partial load answers held and the card stays in Ready', async () => {
  fresh();
  const P = await send('launch.prep', { act: NL, card_id: 'card_426' });
  const L = createLoad({ act: NL, cardId: 'card_426', prep: P, send });
  assert.equal(L.picked.size, 2, 'the ad with no headline is not ticked');
  await L.check();
  const r = await L.load();
  assert.equal(r.card.held, true);
  assert.equal(cardOutcome(r).to, 'held');
  assert.match(cardOutcome(r).why, /stays in Ready/);
  assert.equal(await where('card_426'), 'ready');
  /* the same on a card where only some ads were picked */
  const P2 = await send('launch.prep', { act: NL, card_id: 'card_424' });
  const L2 = createLoad({ act: NL, cardId: 'card_424', prep: P2, send });
  assert.equal(L2.tick(P2.ads[0].file_id, false), null);
  await L2.check();
  assert.equal((await L2.load()).card.held, true);
  assert.equal(await where('card_424'), 'ready');
});
await ok('an HTTP 200 answer with { error } throws with the server\'s words', async () => {
  setWriter(async () => ({ error: 'Ad 426-3 has no headline in the brief. Nothing was loaded.' }));
  await assert.rejects(send('launch.preview', { act: NL, card_id: 'card_426' }), e => e.message === 'Ad 426-3 has no headline in the brief. Nothing was loaded.' && e.status === 200);
  /* and the sample world refuses the same way */
  fresh();
  const P = await send('launch.prep', { act: NL, card_id: 'card_426' });
  const held = P.ads.find(a => a.missing.length);
  await assert.rejects(send('launch.preview', { act: NL, card_id: 'card_426', adset: P.suggested, cta: 'SHOP_NOW', ads: [{ file_id: held.file_id, name: 'x', link: '' }] }), /no headline/);
});
await ok('Load refuses until the same body was checked; more than 12 refused; a held ad cannot be ticked', async () => {
  fresh();
  const P = await send('launch.prep', { act: NL, card_id: 'card_424' });
  const L = createLoad({ act: NL, cardId: 'card_424', prep: P, send });
  sent = [];
  await assert.rejects(L.load(), /Check again first/);
  assert.deepEqual(sent, [], 'nothing sent before a check');
  await L.check();
  L.setName(P.ads[0].file_id, 'A new name');
  assert.equal(L.step(), 'check', 'a changed name resets to Check');
  await assert.rejects(L.load(), /Check again first/);
  assert.ok(!sent.some(s => s.name === 'launch.create'));
  await L.check(); L.setCta('LEARN_MORE'); assert.equal(L.step(), 'check', 'a changed button resets');
  await L.check(); L.setAdset('9900102'); assert.equal(L.step(), 'check', 'a changed ad set resets');
  /* 13 tickable ads: only 12 go in */
  const many = { suggested: '9900101', adsets: [{ id: '9900101', name: 'Set' }], ads: Array.from({ length: 13 }, (_, i) => ({ file_id: 'f' + i, ad: '1-' + i, name: 'n' + i, missing: [], link: { value: '' } })) };
  const M = createLoad({ act: NL, cardId: 'c', prep: many, send: async () => ({ ok: true, rows: [] }) });
  assert.equal(M.picked.size, MAX_GO);
  assert.match(M.tick('f12', true), /Up to 12/);
  assert.equal(M.picked.size, 12);
  M.state.picked.add('f12');
  assert.match(M.refusal(), /Up to 12/);
  await assert.rejects(M.check(), /Up to 12/);
  /* an ad with missing cannot be ticked */
  const P2 = await send('launch.prep', { act: NL, card_id: 'card_426' });
  const L2 = createLoad({ act: NL, cardId: 'card_426', prep: P2, send });
  const held = P2.ads.find(a => a.missing.length);
  assert.match(L2.tick(held.file_id, true), /No headline/);
  assert.ok(!L2.picked.has(held.file_id));
});
await ok('counts and filters use the server\'s late and needs_client; a live card is never late', () => {
  const cards = [
    { id: 'a', board: 'making', late: true }, { id: 'b', board: 'review', needs_client: 'ad' }, { id: 'c', board: 'ready', assignee: 'Sam Rivera' },
    { id: 'd', board: 'live', late: true, needs_client: 'ad' }, { id: 'e', board: 'review', due: '2000-01-01' }, { id: 'f', board: 'off', late: true },
  ];
  assert.deepEqual(counts(cards), { needs: 1, ready: 1, late: 1 });
  assert.equal(isLate(cards[3]), false, 'live is never late');
  assert.equal(isLate(cards[4]), false, 'a past due date without the server\'s flag is not late');
  assert.deepEqual(shown(cards, { filter: 'late' }).map(c => c.id), ['a']);
  assert.deepEqual(shown(cards, { filter: 'needs' }).map(c => c.id), ['b']);
  assert.deepEqual(shown(cards, { mine: true, me: 'Sam Rivera' }).map(c => c.id), ['c']);
  assert.deepEqual(shown(cards, { mine: true, me: '' }), [], 'Mine with no name shows nothing');
  const cols = boardColumns(cards);
  assert.deepEqual(cols.map(c => c.label), ['Brief', 'Making', 'Review', 'Ready', 'Live']);
  assert.ok(!cols.some(col => col.cards.some(c => c.id === 'f')), 'Off is not drawn');
  assert.deepEqual(boardColumns([{ id: 's', board: 'scheduled' }])[3].cards.map(c => c.id), ['s'], 'Scheduled sits in Ready');
  /* the sample board: one card in every column, one Ready card with 3 approved ads */
  resetSample();
  const sb = sampleBoard(NL).cards;
  assert.ok(boardColumns(sb).every(col => col.cards.length > 0), 'every column has a card');
  const w = dueThisWeek([{ board: 'ready', due: '2026-12-02' }, { board: 'making', due: '2026-12-03' }, { board: 'live', due: '2026-12-09' }], '2026-12-01');
  assert.deepEqual([w.done, w.total, w.from, w.to], [1, 2, '2026-11-30', '2026-12-06']);
});
await ok('client and See as client cannot write; the client lists hold only needs_client cards and no owner names', () => {
  assert.equal(canWrite({ role: 'client', me: { role: 'client' } }), false);
  assert.equal(canWrite({ role: 'client', realRole: 'team', asClient: true, me: { role: 'team' } }), false);
  assert.equal(canWrite({ role: 'team', me: { role: 'team', access: 'viewer' } }), false);
  assert.equal(canWrite({ role: 'team', me: { role: 'team' } }), true);
  assert.equal(canWrite({ role: 'owner', me: { role: 'owner' } }), true);
  resetSample();
  const team = sampleBoard(NL);
  const names = [...new Set(team.cards.map(c => c.assignee).filter(Boolean))];
  for (const answer of [team, sampleBoard(NL, { client: true })]) {
    const L = clientLists(answer);
    assert.deepEqual(L.needs.map(c => c.id), team.cards.filter(c => c.needs_client && !['live', 'off'].includes(c.board)).map(c => c.id));
    const text = JSON.stringify(L);
    for (const n of names) assert.ok(!text.includes(n), 'no owner name ' + n);
    assert.ok(!/"(assignee|owner|open_notes|approved_by)"/.test(text), 'no team keys');
  }
});
await ok('the brief is read as plain lines, never as html', () => {
  const l = briefLines('<p><strong>Offer:</strong> Buy one &amp; get one</p><h3>Must show</h3><ul><li>The belt</li><li>The <b>logo</b></li></ul><p><script>x</script>Plain</p>');
  assert.deepEqual(l[0], { label: 'Offer', text: 'Buy one & get one' });
  assert.deepEqual(l.slice(1, 3), [{ label: 'Must show', text: 'The belt' }, { label: 'Must show', text: 'The logo' }]);
  assert.ok(l.every(x => !/[<>]/.test(x.text)));
});
await ok('every write on the Production page goes through write.js with a name on the list; no fetch or method', () => {
  const dir = path.join(ROOT, 'pages', 'creative');
  const files = fs.readdirSync(dir).filter(f => f.endsWith('.js'));
  const names = new Set();
  for (const f of files) {
    const s = fs.readFileSync(path.join(dir, f), 'utf8');
    assert.ok(!/\bfetch\b/.test(s.replace(/\/\*[\s\S]*?\*\//g, '')), f + ' has no fetch');
    assert.ok(!/\bmethod\s*:/.test(s), f + ' has no method key');
    for (const m of s.matchAll(/\b(?:send|write)\(\s*'([a-z]+\.[a-z]+)'/g)) names.add(m[1]);
    for (const m of s.matchAll(/run\([^,]+,\s*'([a-z]+\.[a-z]+)'/g)) names.add(m[1]);
    if (f !== 'reads.js') assert.ok(!/from '\.\.\/\.\.\/write\.js'/.test(s) || /\bsetWriter\b|\bWRITES\b/.test(s), f + ' imports write.js only for setWriter or WRITES');
  }
  for (const n of ['prod.move', 'prod.field', 'prod.decide', 'prod.comment', 'prod.send', 'prod.share', 'launch.prep', 'launch.preview', 'launch.create']) assert.ok(names.has(n), n + ' is used');
  for (const n of names) {
    if (n === 'meta.undo') { assert.match(fs.readFileSync(path.join(dir, 'load.js'), 'utf8'), /hasOwnProperty\.call\(WRITES, 'meta\.undo'\)/, 'Undo only when Track A added meta.undo'); continue; }
    assert.ok(Object.prototype.hasOwnProperty.call(WRITES, n), n + ' is on the list');
  }
});
await ok('sample mode with no writer sends nothing', async () => {
  setWriter(null);
  globalThis.fetch = async () => { throw new Error('no network in tests'); };
  assert.deepEqual(await send('prod.move', { id: 'card_438', to: 'making' }), { ok: true, sample: true });
});

setWriter(null);
done('production');
