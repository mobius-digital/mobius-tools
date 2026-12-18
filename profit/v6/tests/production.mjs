// node tests/production.mjs (from profit/v6). Creative > Production: a Ready card loads into Meta and lands in Live
// only on the worker's word, a partial load stays in Ready, a 200 answer with { error } throws the server's words,
// Load waits for a Check of the same body, the counts read the server's late and needs_client, the client side
// has no write and no owner names, and every write is a write.js name on the list.
import { whoName } from '../session.js';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { useFixtures, ok, done, NL } from './_fixtures.mjs';
import { setWriter, WRITES } from '../write.js';
import { isSample } from '../data.js';
import { boardFor, send } from '../pages/creative/reads.js';
import { sampleWrite, sampleBoard, resetSample } from '../pages/creative/sample.js';
import { createLoad, cardOutcome, counts, shown, isLate, isStale, staleWhy, titleLiveDay, canWrite, clientLists, boardColumns, briefLines, dueThisWeek, MAX_GO, CTAS, reviewKind, decideBody } from '../pages/creative/model.js';
import { loadReview } from '../pages/creative/review.js';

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
await ok('the chips count their columns (In review, Ready), Late is the server\'s flag; a live card is never late', () => {
  const cards = [
    { id: 'a', board: 'making', late: true }, { id: 'b', board: 'review', needs_client: 'ad' }, { id: 'c', board: 'ready', assignee: 'Sam Rivera' },
    { id: 'd', board: 'live', late: true, needs_client: 'ad' }, { id: 'e', board: 'review', due: '2000-01-01' }, { id: 'f', board: 'off', late: true },
    { id: 'g', board: 'scheduled', due: '2000-01-01' },
  ];
  /* audit 2026-12-06: "Needs review 0" beside a Review column holding a card; the chips now match the columns */
  assert.deepEqual(counts(cards), { needs: 2, ready: 2, late: 1, stale: 0 });
  const inCol = Object.fromEntries(boardColumns(cards).map(c => [c.id, c.cards.length]));
  assert.equal(counts(cards).needs, inCol.review, 'In review = the Review column');
  assert.equal(counts(cards).ready, inCol.ready, 'Ready = the Ready column (Scheduled sits there)');
  assert.equal(isLate(cards[3]), false, 'live is never late');
  assert.equal(isLate(cards[4]), false, 'a past due date without the server\'s flag is not late');
  assert.deepEqual(shown(cards, { filter: 'late' }).map(c => c.id), ['a']);
  assert.deepEqual(shown(cards, { filter: 'needs' }).map(c => c.id), ['b', 'e']);
  assert.deepEqual(shown(cards, { mine: true, me: 'Sam Rivera' }).map(c => c.id), ['c']);
  assert.deepEqual(shown(cards, { mine: true, me: '' }), [], 'Mine with no name shows nothing');
  /* 2026-12-18 (Ahsan): a teammate's sign-in name is the first name from the email; the card holds the full name */
  assert.deepEqual(shown(cards, { mine: true, me: 'Sam' }).map(c => c.id), ['c'], 'first name from the sign-in matches the full name on the card');
  assert.deepEqual(shown(cards, { mine: true, me: 'sam rivera' }).map(c => c.id), ['c']);
  assert.equal(whoName({ email: 'sam@example.com', role: 'team' }), 'Sam', 'a team sign-in has no name: it comes from the email');
  const cols = boardColumns(cards);
  assert.deepEqual(cols.map(c => c.label), ['Brief', 'Making', 'In review', 'Ready', 'Live']);
  assert.ok(!cols.some(col => col.cards.some(c => c.id === 'f')), 'Off is not drawn');
  assert.deepEqual(boardColumns([{ id: 's', board: 'scheduled' }])[3].cards.map(c => c.id), ['s'], 'Scheduled sits in Ready');
  /* the sample board: one card in every column, one Ready card with 3 approved ads */
  resetSample();
  const sb = sampleBoard(NL).cards;
  assert.ok(boardColumns(sb).every(col => col.cards.length > 0), 'every column has a card');
  const w = dueThisWeek([{ board: 'ready', due: '2026-12-02' }, { board: 'making', due: '2026-12-03' }, { board: 'live', due: '2026-12-09' }], '2026-12-01');
  assert.deepEqual([w.done, w.total, w.from, w.to], [1, 2, '2026-11-30', '2026-12-06']);
});
await ok('old cards nobody closed: a title that says live on a past day, or no move in 30 days, with no due date', () => {
  const T = '2026-12-06';
  assert.equal(titleLiveDay('Bonk BF stills, live Wed Nov 4', T), '2026-11-04');
  assert.equal(titleLiveDay('Gift guide live Dec 20', T), '2026-12-20', 'a day a little ahead stays this year');
  assert.equal(isStale({ board: 'brief', title: 'Gift guide live Dec 20', since: '2026-12-01' }, T), false, 'a card going live later this month is not old');
  assert.equal(titleLiveDay('Summer drop live Aug 20', '2026-03-01'), '2025-08-20', 'months ahead = last year');
  assert.equal(titleLiveDay('New year sale live Jan 3', '2026-12-28'), '2027-01-03', 'January seen in late December is next year');
  assert.equal(titleLiveDay('Holiday ads live Dec 28', '2027-01-05'), '2026-12-28', 'December seen in early January is last year');
  assert.equal(titleLiveDay('Holiday stills', T), '');
  const cards = [
    { id: 's1', board: 'brief', title: 'BF stills, live Wed Nov 4', since: '2026-11-20' },
    { id: 's2', board: 'making', title: 'Polo video', since: '2026-10-01' },
    { id: 'k1', board: 'making', title: 'Polo video', since: '2026-12-01' },
    { id: 'k2', board: 'brief', title: 'BF stills, live Wed Nov 4', due: '2026-12-10', since: '2026-10-01' },
    { id: 'k3', board: 'live', title: 'live Nov 4', since: '2026-10-01' },
    { id: 'k4', board: 'review', title: 'Goes live Dec 5', since: '2026-12-01' },
  ];
  assert.deepEqual(cards.filter(c => isStale(c, T)).map(c => c.id), ['s1', 's2']);
  assert.equal(counts(cards, T).stale, 2);
  assert.deepEqual(shown(cards, { filter: 'stale', today: T }).map(c => c.id), ['s1', 's2']);
  assert.match(staleWhy(cards[0], T), /title says live Nov 4/);
  assert.match(staleWhy(cards[1], T), /no move in 66 days/);
  assert.equal(staleWhy(cards[2], T), '');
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
await ok('changing the ad set reads prep again: an ad set link not typed over follows, a typed link stays, Check again', async () => {
  const prep = { suggested: 's1', why: 'Its own ad set.', set: { id: 's1', count: 4 }, adsets: [{ id: 's1' }, { id: 's2' }], ads: [
    { file_id: 'a', ad: '1-1', name: 'a', missing: [], link: { value: 'https://one.example.com/set', source: 'set' } },
    { file_id: 'b', ad: '1-2', name: 'b', missing: [], link: { value: 'https://one.example.com/typed', source: 'set' } },
    { file_id: 'c', ad: '1-3', name: 'c', missing: [], link: { value: 'https://one.example.com/brief', source: 'shared' } },
    { file_id: 'd', ad: '1-4', name: 'd', missing: [], link: { value: '', source: 'none' } }] };
  const L = createLoad({ act: NL, cardId: 'c1', prep, send: async () => ({ ok: true, rows: [{ ok: true }] }) });
  L.setLink('b', 'https://one.example.com/mine');
  await L.check();
  L.setAdset('s2');
  const q = { set: { id: 's2', count: 9 }, why: 'Your pick.', ads: [
    { file_id: 'a', link: { value: 'https://two.example.com/set', source: 'set' } }, { file_id: 'b', link: { value: 'https://two.example.com/set', source: 'set' } },
    { file_id: 'c', link: { value: 'https://one.example.com/brief', source: 'shared' } }, { file_id: 'd', link: { value: 'https://two.example.com/set', source: 'set' } }] };
  L.applyPrep(q);
  assert.equal(L.state.links.a, 'https://two.example.com/set', 'an ad set link follows the new ad set');
  assert.equal(L.state.links.b, 'https://one.example.com/mine', 'a typed link stays');
  assert.equal(L.state.links.c, 'https://one.example.com/brief', 'a brief link stays');
  assert.equal(L.state.links.d, 'https://two.example.com/set', 'an empty link takes the ad set link');
  assert.equal(prep.set.id, 's2');
  assert.equal(prep.why, 'Its own ad set.', 'the suggested why is kept for when the pick goes back');
  assert.equal(L.step(), 'check');
  assert.equal(L.body().adset, 's2');
});
await ok('the button list matches the worker; a card error from cardToLive is said, not dropped', () => {
  assert.deepEqual(CTAS.map(c => c[0]), ['SHOP_NOW', 'LEARN_MORE', 'ORDER_NOW', 'BUY_NOW', 'GET_OFFER', 'SIGN_UP', 'SUBSCRIBE', 'CONTACT_US', 'SEE_MORE', 'NO_BUTTON']);
  const ah = fs.readFileSync(path.join(ROOT, '..', '..', 'account-health', 'worker', 'src', 'launch.js'), 'utf8');
  assert.match(ah, /const CTAS = \['SHOP_NOW', 'LEARN_MORE', 'ORDER_NOW', 'BUY_NOW', 'GET_OFFER', 'SIGN_UP', 'SUBSCRIBE', 'CONTACT_US', 'SEE_MORE', 'NO_BUTTON'\]/);
  assert.deepEqual(cardOutcome({ card: { error: 'Asana timed out' } }), { to: 'error', why: 'The ads are in Meta but the card did not move: Asana timed out' });
  assert.deepEqual(cardOutcome({}), { to: null, why: null });
});
await ok('an idea sent to the client is answerable: no file_id, the words with changes; the first three answerable cards are read', async () => {
  assert.equal(reviewKind({ what: 'idea' }, { ads: [] }), 'idea');
  assert.equal(reviewKind({ what: 'ad' }, { ads: [] }), null, 'ads sent but no files yet');
  assert.equal(reviewKind({ what: 'ad' }, { ads: [{}] }), 'ads');
  assert.equal(reviewKind({ what: 'idea' }, null), null);
  assert.deepEqual(decideBody({ id: 'c', ok: true }), { id: 'c', ok: true, reset: false, body: '' });
  assert.deepEqual(decideBody({ id: 'c', ok: false, note: 'More gifts' }), { id: 'c', ok: false, reset: false, body: 'More gifts' });
  assert.deepEqual(decideBody({ id: 'c', fileId: 'f1', ok: true }), { id: 'c', file_id: 'f1', ok: true, reset: false, body: '' });
  fresh();
  const data = await loadReview(sampleBoard(NL, { client: true }));
  assert.deepEqual(Object.keys(data.sheets).sort(), ['card_434', 'card_438']);
  const r = await send('prod.decide', decideBody({ id: 'card_438', ok: false, note: 'Swap the travel kit for the towel' }));
  assert.equal(r.ok, true);
  assert.deepEqual(sent.map(s => Object.keys(s.body).sort()), [['body', 'id', 'ok', 'reset']], 'no file_id on an idea');
  /* a client list where the first waiting cards have no files yet still reaches the answerable ones */
  const many = { client: true, needs: [{ id: 'x1', what: 'ad' }, { id: 'x2', what: 'ad' }, { id: 'card_434', what: 'ad' }], coming: [] };
  const d2 = await loadReview(many);
  assert.deepEqual(Object.keys(d2.sheets), ['card_434']);
});
const page = (await import('../pages/creative/production.js')).default;
await ok('the page reads inside render (no load), so a newer saved read never redraws under an open card', () => {
  const src = fs.readFileSync(path.join(ROOT, 'pages', 'creative', 'production.js'), 'utf8');
  assert.ok(page && typeof page.render === 'function' && !('load' in page), 'the page module loads and has render, no load');
  assert.ok(!/^\s*(async\s+)?load\s*\(/m.test(src), 'no load() on the page module');
  assert.match(src, /SHEET\.leave\(\)/, 'cleanup keeps ?card=');
  assert.match(src, /SHEET\.close\(true\)[\s\S]*SHEET = openCard/, 'the open card closes before another opens');
});

await ok('while a create is in flight nothing on the Load can change, and a second create is refused', async () => {
  let release;
  const gate = new Promise(r => { release = r; });
  const prep = { suggested: 's1', adsets: [{ id: 's1' }, { id: 's2' }], ads: [{ file_id: 'a', ad: '1-1', name: 'a', missing: [], link: { value: 'https://one.example.com', source: 'set' } }, { file_id: 'b', ad: '1-2', name: 'b', missing: [], link: { value: '' } }] };
  const names = [];
  const L = createLoad({ act: NL, cardId: 'c1', prep, send: async name => { names.push(name); if (name === 'launch.create') await gate; return { ok: true, rows: [{ ok: true }] }; } });
  await L.check();
  const flight = L.load();
  assert.equal(L.creating, true);
  for (const no of [L.setAdset('s2'), L.setCta('LEARN_MORE'), L.tick('b', false), L.setName('a', 'x'), L.setLink('a', 'y')]) assert.match(no, /Loading into Meta now/);
  L.applyPrep({ set: { id: 's2' }, ads: [{ file_id: 'a', link: { value: 'https://two.example.com', source: 'set' } }] });
  assert.equal(L.state.links.a, 'https://one.example.com', 'a prep answer during a create changes nothing');
  assert.deepEqual([L.state.adset, L.state.cta, L.picked.size, L.state.names.a], ['s1', 'SHOP_NOW', 2, 'a']);
  await assert.rejects(L.load(), /Loading into Meta now/);
  release(); await flight;
  assert.equal(L.creating, false);
  assert.deepEqual(names, ['launch.preview', 'launch.create'], 'one create only');
  assert.equal(L.setCta('LEARN_MORE'), null, 'changes work again after the answer');
});
await ok('the board reads fresh, a change draft belongs to its ad, the Load has its own prep flag', () => {
  const src = f => fs.readFileSync(path.join(ROOT, 'pages', 'creative', f), 'utf8');
  assert.match(src('production.js'), /readAll\(ctx, \{ fresh: true \}\)\.then\(draw, fail\)/);
  assert.match(src('sheet.js'), /state\.askText\[ad\.file_id\]/);
  assert.ok(!/state\.askText = /.test(src('sheet.js')), 'no single shared draft');
  assert.match(src('load.js'), /prepping = true/);
});

await ok('sample mode with no writer sends nothing', async () => {
  setWriter(null);
  globalThis.fetch = async () => { throw new Error('no network in tests'); };
  assert.deepEqual(await send('prod.move', { id: 'card_438', to: 'making' }), { ok: true, sample: true });
});

setWriter(null);
await ok('WRITES-15/16: Approve all and Add a note toasts read the answer, never fixed text', async () => {
  const { approveAllWords, commentWords } = await import('../pages/creative/sheet.js');
  assert.equal(approveAllWords({ count: 3, all_approved: true, moved: 'ready' }), '3 ads approved. The card moved to Ready.');
  assert.equal(approveAllWords({ count: 2, all_approved: false, moved: null }), '2 ads approved. Some ads still wait, so the card stays in Review.');
  assert.equal(approveAllWords({ count: 1, all_approved: true, moved: null }), '1 ad approved. Every ad on the card is approved.');
  assert.equal(commentWords({ later: true }, 'Looks good @sam'), 'Note added. The people named get a Slack message.');
  assert.equal(commentWords({ later: true }, 'Looks good'), 'Note added.');
  assert.equal(commentWords({ mentions: ['sam'] }, 'x'), 'Note added. The people named were told in Slack.');
});

done('production');
