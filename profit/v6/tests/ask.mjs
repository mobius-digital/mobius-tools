// node tests/ask.mjs (from profit/v6). The Ask panel (pages/ask/): the ask.send body (question, the last 4 turns,
// runId, screen from the route, brand and dates), a 200 with { error } is an error card that keeps the question, a
// proposal is only words until Apply (exactly one ask.apply { id }; No thanks sends cancel), a second tap is refused
// and the card says so, ask.send keeps the read cache and ask.apply empties it, See as client and a viewer get no
// Apply, Open the page maps known lines only, lx:ask with text asks once, sample mode sends nothing, the folder sends
// only its two names and never sets innerHTML, and the shell has the button without typing the product name.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ok, done, useFixtures, NL } from './_fixtures.mjs';
import { setSession, session } from '../session.js';
import { WRITES, setWriter } from '../write.js';
import { setReader, read, isSample, setUser } from '../data.js';
import { APP_NAME, AI_NAME } from '../config.js';
import { askBody, screenOf, answerOf, createThread, canApply, isViewer, openHref, askIntent, historyOf, newRunId, threadKey, contextLine, suggestionsFor, chartLines, SENDS, MAX_THREAD, partialOf, pageTitle, NO_ANSWER, REFUSED_HINT } from '../pages/ask/model.js';
import { threadOf, dropThreads, forgetThreads } from '../pages/ask/panel.js';
import { settingNow, saveSetting } from '../data.js';
import { CK } from './_fixtures.mjs';
import { send, askSend, askApply } from '../pages/ask/reads.js';
import { SAMPLE_QUESTIONS, resetSample, sampleWrite } from '../pages/ask/sample.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const ASK_DIR = path.join(ROOT, 'pages', 'ask');
const ROUTE = { view: 'brand', brand: 'northlake-golf', line: 'home', tab: 'index' };
const WIN = { preset: '7d', from: '2026-11-21', to: '2026-11-27', label: 'Last 7 days', dates: 'Nov 21 to 27' };
const BRAND = { id: NL, name: 'Northlake Golf', slug: 'northlake-golf' };
const NO_NET = async () => { throw new Error('no network in tests'); };

/** A real (not sample) reader that counts, and a writer that records. */
function realDoors(answers = {}) {
  const reads = [], writes = [];
  setReader(async p => { reads.push(p); return { n: reads.length }; });
  setWriter(async (name, body) => { writes.push({ name, body: structuredClone(body) }); const a = answers[name]; return typeof a === 'function' ? a(body) : a || { ok: true }; });
  return { reads, writes };
}
const memThread = (doors, start = []) => {
  let kept = start;
  return createThread({ send: askSend, apply: b => askApply(b.id, !!b.cancel), load: () => kept, save: l => { kept = l; } });
};

await ok('the two names are on the write list, to account-health, and ask.send keeps the read cache', async () => {
  assert.deepEqual(Object.values(WRITES['ask.send']), ['ah', 'POST', '/api/ask']);
  assert.deepEqual(Object.values(WRITES['ask.apply']), ['ah', 'POST', '/api/ask/apply']);
  assert.deepEqual(SENDS, ['ask.send', 'ask.apply']);
  assert.match(src('write.js'), /KEEP_CACHE = new Set\(\[[^\]]*'ask\.send'/);
  assert.doesNotMatch(src('write.js').match(/KEEP_CACHE = new Set\(\[[^\]]*\]/)[0], /ask\.apply/);
});

await ok('the ask.send body: question, the last 4 turns as history, a runId the server takes, the screen', async () => {
  await useFixtures();
  const { writes } = realDoors({ 'ask.send': { answer: 'Fine.' } });
  const old = Array.from({ length: 6 }, (_, i) => ({ q: 'Q' + i, at: i, lines: ['A' + i], proposals: [], error: i === 5 }));
  const t = memThread(null, old);
  const pg = { route: ROUTE, brand: BRAND, win: WIN, title: 'Home' };
  await t.ask('  Why did MER move?  ', { screen: screenOf(pg) });
  assert.equal(writes.length, 1);
  const b = writes[0].body;
  assert.equal(writes[0].name, 'ask.send');
  assert.equal(b.question, 'Why did MER move?');
  assert.deepEqual(b.history.filter(m => m.role === 'user').map(m => m.text), ['Q1', 'Q2', 'Q3', 'Q4'], 'the last 4 good turns; an error turn is left out');
  assert.deepEqual(b.history.slice(0, 2), [{ role: 'user', text: 'Q1' }, { role: 'assistant', text: 'A1' }]);
  assert.match(b.runId, /^[a-z0-9]{6,16}$/);
  for (let i = 0; i < 50; i++) assert.match(newRunId(), /^[a-z0-9]{6,16}$/);
  assert.deepEqual(b.screen, { screen: 'Home', screen_id: 'home/index', route: '#/brand/northlake-golf/home/index', brand_selected: 'Northlake Golf', act_id: NL,
    range: '7d', from: '2026-11-21', to: '2026-11-27', window: 'Last 7 days', page_summary: null });
  assert.ok(!('full' in b));
  assert.equal(askBody('x', { full: true }).full, true);
  assert.equal(screenOf({ route: { view: 'agency', brand: 'all', line: 'all-brands', tab: 'index' } }).brand_selected, 'Agency view (every client)');
  assert.equal(historyOf([]).length, 0);
  setWriter(null); setReader(null);
});

await ok('a 200 with { error } is an error card and the thread keeps the question', async () => {
  const { writes } = realDoors({ 'ask.send': { error: 'The daily limit is used up.' } });
  await assert.rejects(send('ask.send', { question: 'x' }), e => e.status === 200 && e.message === 'The daily limit is used up.');
  const t = memThread();
  const a = await t.ask('How is the month?', {});
  assert.equal(a.error, true);
  assert.equal(a.q, 'How is the month?');
  assert.match(a.lines[0], /The daily limit is used up/);
  assert.equal(t.items().at(-1), a);
  assert.equal(answerOf('q', { error: 'No.' }).error, true);
  assert.equal(writes.length, 2);
  setWriter(null); setReader(null);
});

await ok('a proposal is a card and sends nothing; Apply sends exactly one ask.apply { id }; a second tap is refused', async () => {
  const used = new Set();
  const { writes } = realDoors({
    'ask.send': { answer: 'Raise it.', proposals: [{ id: 'p1', summary: 'Raise Holiday Sale to $500', detail: 'Now $400\nAfter $500' }] },
    'ask.apply': b => (used.has(b.id) ? { error: 'That proposal has expired or was already handled.' } : (used.add(b.id), { ok: true, note: 'Budget set to $500.' })),
  });
  const t = memThread();
  const a = await t.ask('What first?', {});
  assert.equal(writes.length, 1, 'an answer with a proposal sends nothing more');
  assert.equal(a.proposals.length, 1);
  assert.deepEqual({ id: a.proposals[0].id, summary: a.proposals[0].summary, detail: a.proposals[0].detail, state: a.proposals[0].state }, { id: 'p1', summary: 'Raise Holiday Sale to $500', detail: ['Now $400', 'After $500'], state: 'open' });
  const r = await t.decide(a, 'p1', true);
  assert.deepEqual(r, { ok: true, tone: 'good', words: 'Budget set to $500.' });
  assert.deepEqual(writes.slice(1), [{ name: 'ask.apply', body: { id: 'p1' } }]);
  assert.equal(a.proposals[0].state, 'applied');
  assert.deepEqual(await t.decide(a, 'p1', true), { skipped: true }, 'the card does not send twice');
  assert.equal(writes.length, 2);
  /* a second tap that reaches the server (another tab, a reload): refused, and the card says so */
  const b = answerOf('again', { answer: 'x', proposals: [{ id: 'p1', summary: 'Raise' }] });
  const r2 = await t.decide(b, 'p1', true);
  assert.equal(r2.error, 'That proposal has expired or was already handled.');
  assert.equal(b.proposals[0].state, 'refused');
  setWriter(null); setReader(null);
});

await ok('No thanks sends { id, cancel: true }; a grouped proposal is one card with its items', async () => {
  const { writes } = realDoors({ 'ask.send': { answer: 'Two.', proposals: [{ id: 'a,b', group: true, summary: '2 changes, one approval', items: [{ id: 'a', summary: 'Turn off A' }, { id: 'b', summary: 'Turn off B' }] }] } });
  const t = memThread();
  const a = await t.ask('Why?', {});
  assert.equal(a.proposals.length, 1);
  assert.equal(a.proposals[0].group, true);
  assert.deepEqual(a.proposals[0].items.map(i => i.summary), ['Turn off A', 'Turn off B']);
  const r = await t.decide(a, 'a,b', false);
  assert.equal(r.ok, true);
  assert.deepEqual(writes.at(-1), { name: 'ask.apply', body: { id: 'a,b', cancel: true } });
  assert.equal(a.proposals[0].state, 'declined');
  setWriter(null); setReader(null);
});

await ok('ask.send keeps the read cache (one request), ask.apply empties it', async () => {
  const { reads } = realDoors({ 'ask.send': { answer: 'ok' } });
  assert.equal(isSample(), false);
  await read('/api/hub/store?act=x', { maxAge: 60e3 });
  await askSend({ question: 'x' });
  await read('/api/hub/store?act=x', { maxAge: 60e3 });
  assert.equal(reads.length, 1, 'read before and after ask.send = one request');
  await askApply('p9');
  await read('/api/hub/store?act=x', { maxAge: 60e3 });
  assert.equal(reads.length, 2, 'the read after ask.apply is new');
  setWriter(null); setReader(null);
});

await ok('WRITES-11: a read only login gets no Ask button, no Ask panel and no Send a note (the worker refuses them)', () => {
  assert.equal(isViewer({ role: 'team', me: { role: 'viewer' } }), true);
  assert.equal(isViewer({ role: 'team', me: { access: 'viewer' } }), true);
  assert.equal(isViewer({ role: 'team', me: { read_only: true } }), true);
  assert.equal(isViewer({ role: 'team', me: { role: 'team' } }), false);
  assert.equal(isViewer(null), false);
  assert.match(src('shell.js'), /function askButton\(\) \{\r?\n  if \(isViewer\(S\.session\)\) return null;/);
  assert.match(src('pages/ask/panel.js'), /export function openAsk\([^)]*\) \{\r?\n[^\n]*\n  if \(isViewer\(session\(\)\)\) return null;/);
  const notes = src('pages/notes/sheet.js');
  assert.match(notes, /export function openNoteSheet\(\) \{\r?\n  if \(isViewer\(session\(\)\)\) return;/);
  assert.match(notes, /b\.hidden = isViewer\(session\(\)\)/);
});

await ok('See as client, a client and a read only viewer get no Apply; the team and the owner do', async () => {
  await useFixtures();
  assert.equal(canApply(session()), true, 'owner');
  assert.equal(canApply(setSession({ asClient: true })), false, 'See as client');
  setSession({ asClient: false });
  assert.equal(canApply({ role: 'client', me: {} }), false);
  assert.equal(canApply({ role: 'team', me: { role: 'viewer' } }), false);
  assert.equal(canApply({ role: 'team', me: { access: 'viewer' } }), false);
  assert.equal(canApply({ role: 'team', me: { read_only: true } }), false);
  assert.equal(canApply({ role: 'team', me: { role: 'team' } }), true);
  /* the panel draws no Apply button when canApply is false */
  assert.match(src('pages/ask/panel.js'), /else if \(!may\) foot = /);
});

await ok('Open the page: known lines map to the v6 page on the brand on screen, unknown lines get no link', () => {
  assert.equal(openHref({ line: 'month', tab: 'pace' }, ROUTE), '#/brand/northlake-golf/plan/pace');
  assert.equal(openHref({ line: 'month', tab: 'profit' }, ROUTE), '#/brand/northlake-golf/plan/profit');
  assert.equal(openHref({ line: 'meta', tab: 'top-ads' }, ROUTE), '#/brand/northlake-golf/ads/meta');
  assert.equal(openHref({ line: 'meta', tab: 'changes' }, ROUTE), '#/brand/northlake-golf/changes/index');
  assert.equal(openHref({ line: 'customers', tab: 'snapshot' }, ROUTE), '#/brand/northlake-golf/customers/value');
  assert.equal(openHref({ line: 'production', tab: 'board' }, ROUTE), '#/brand/northlake-golf/creative/production');
  assert.equal(openHref({ line: 'sales', tab: 'by-day' }, { view: 'agency', brand: 'all' }), '#/brand/all/store/sales');
  assert.equal(openHref({ line: 'nowhere', tab: 'x' }, ROUTE), null);
  assert.equal(openHref(null, ROUTE), null);
  const a = answerOf('q', { answer: 'x\nOpen the page: https://example.com\nSource: TW', lookup: true, sources: 'Triple Whale', open: { line: 'month', tab: 'pace' }, ask_why: true });
  assert.deepEqual(a.lines, ['x'], 'a lookup drops its own link and source lines');
  assert.equal(a.source, 'Source: Triple Whale');
  assert.equal(a.why, true);
  assert.equal(answerOf('q', { answer: 'x', ask_why: true }, { full: true }).why, false, 'Ask why is not offered on the full answer');
});

await ok('lx:ask with text asks once, without text only opens; a second ask while waiting sends nothing', async () => {
  assert.deepEqual(askIntent({ text: '  Why?  ', route: ROUTE }), { open: true, ask: 'Why?' });
  assert.deepEqual(askIntent({}), { open: true, ask: null });
  assert.deepEqual(askIntent(null), { open: true, ask: null });
  assert.deepEqual(askIntent({ text: '   ' }), { open: true, ask: null });
  let release;
  const { writes } = realDoors({ 'ask.send': () => new Promise(r => { release = () => r({ answer: 'ok' }); }) });
  const t = memThread();
  const first = t.ask('One');
  await new Promise(r => setTimeout(r, 5));
  assert.equal(t.busy, true);
  assert.equal(await t.ask('Two'), null);
  release();
  await first;
  assert.equal(writes.length, 1);
  assert.equal(t.busy, false);
  /* the panel listens for lx:ask and asks only when there is text */
  const p = src('pages/ask/panel.js');
  assert.match(p, /addEventListener\('lx:ask'/);
  assert.match(p, /if \(text\) P\.ask\(text\);\s*else P\.focus\(\);/);
  setWriter(null); setReader(null);
});

await ok('sample mode with no writer sends nothing and answers the three questions', async () => {
  await useFixtures();
  setWriter(null);
  resetSample();
  let n = 0;
  globalThis.fetch = async () => { n++; throw new Error('sent'); };
  const t = memThread();
  const a = await t.ask(SAMPLE_QUESTIONS[1], {});
  assert.equal(a.proposals.length, 1);
  assert.equal((await t.decide(a, a.proposals[0].id, true)).ok, true);
  const g = await t.ask(SAMPLE_QUESTIONS[2], {});
  assert.equal(g.proposals[0].group, true);
  const other = await t.ask('Anything else?', {});
  assert.match(other.lines[0], new RegExp('only answers the three questions'));
  assert.equal(n, 0);
  assert.equal((await sampleWrite('ask.apply', { id: a.proposals[0].id }, { delay: 0 })).error, 'That proposal has expired or was already handled.');
  assert.deepEqual(SAMPLE_QUESTIONS, suggestionsFor(ROUTE, BRAND), 'the Home suggestions are the sample questions');
  globalThis.fetch = NO_NET;
});

await ok('the thread is kept per brand, the last 12', async () => {
  assert.equal(threadKey(NL), 'ask.thread:' + NL);
  assert.equal(threadKey(null), 'ask.thread:all');
  realDoors({ 'ask.send': { answer: 'ok' } });
  let kept = [];
  const t = createThread({ send: askSend, apply: () => ({}), load: () => kept, save: l => { kept = l; } });
  for (let i = 0; i < MAX_THREAD + 3; i++) await t.ask('Q' + i);
  assert.equal(kept.length, MAX_THREAD);
  assert.equal(kept[0].q, 'Q3');
  setWriter(null); setReader(null);
});

await ok('words: the context line, a chart as text lines', () => {
  assert.equal(contextLine({ title: 'Home', brand: BRAND, win: WIN }), 'Asking with this page: Home, Northlake Golf, Last 7 days (Nov 21 to 27)');
  assert.equal(contextLine({}), 'Asking with this page: this page, every brand');
  assert.deepEqual(chartLines({ title: 'ROAS', unit: 'x', labels: ['A', 'B'], series: [{ name: 'ROAS', values: [2.1, 1.6] }], goal: 2.5 }), ['ROAS: A 2.1x, B 1.6x (goal 2.5x)']);
  const a = answerOf('q', { answer: 'Words.\n\n```chart {"type":"bar","title":"Spend","unit":"$","labels":["Mon"],"series":[{"name":"Spend","values":[1200]}]}```' });
  assert.deepEqual(a.lines, ['Words.', 'Spend: Mon $1,200']);
});

await ok('pages/ask sends only its two names, through write.js, and never sets innerHTML', () => {
  const files = fs.readdirSync(ASK_DIR).filter(f => f.endsWith('.js'));
  assert.deepEqual(files.sort(), ['model.js', 'panel.js', 'reads.js', 'sample.js', 'styles.js']);
  for (const f of files) {
    const s = fs.readFileSync(path.join(ASK_DIR, f), 'utf8');
    assert.ok(!/innerHTML|outerHTML|insertAdjacentHTML/.test(s), f + ' sets HTML');
    assert.ok(!new RegExp('\\b' + 'fet' + 'ch' + '\\b').test(s), f + ' opens the network');
    for (const m of s.matchAll(/\b(?:send|write)\(\s*'([a-z.]+)'/g)) assert.ok(SENDS.includes(m[1]), f + ' sends ' + m[1]);
    for (const m of s.matchAll(/'(ask\.[a-z]+)'/g)) assert.ok(SENDS.includes(m[1]), f + ' names ' + m[1]);
  }
  assert.match(src('pages/ask/reads.js'), /from '\.\.\/\.\.\/write\.js'/);
});

await ok('the shell has the Ask button in both rows and does not type the product name', () => {
  const s = src('shell.js');
  assert.match(s, /function askButton\(\)/);
  assert.match(s, /'aria-label': 'Ask ' \+ AI_NAME/);
  assert.match(s, /new CustomEvent\('lx:ask', \{ detail: \{\} \}\)/);
  assert.match(s, /askButton\(\), themeButton\(\), S\.slot\)/, 'desktop row');
  assert.match(s, /askButton\(\), themeButton\(\), bellButton\(\), meButton\(\)\)/, 'phone row');
  assert.ok(!new RegExp('\\b' + APP_NAME + '\\b').test(s));
  assert.ok(!s.includes(AI_NAME), 'the AI name is never typed out');
  assert.match(src('app.js'), /import\('\.\/pages\/ask\/panel\.js'\)\.then\(m => m\.mountAsk\(\)\)/);
});

await ok('REVIEW 1: a refused Apply shows the server words and never says "Not applied"', async () => {
  realDoors({ 'ask.apply': { error: 'Already handled or expired.' } });
  const t = memThread();
  const b = answerOf('q', { answer: 'x', proposals: [{ id: 'p7', summary: 'Raise' }] });
  const r = await t.decide(b, 'p7', true);
  assert.equal(r.error, 'Already handled or expired.');
  assert.equal(b.proposals[0].state, 'refused');
  assert.equal(b.proposals[0].note, 'Already handled or expired.');
  assert.match(REFUSED_HINT, /Check Changes/);
  const refusedLine = src('pages/ask/panel.js').split('\n').find(l => /p\.state === 'refused'\) foot =/.test(l));
  assert.ok(refusedLine && !/Not applied/.test(refusedLine), 'the refused card does not say Not applied');
  assert.match(refusedLine, /REFUSED_HINT/);
  setWriter(null); setReader(null);
});

await ok('REVIEW 2: a grouped Apply that partly fails is "partly applied", warn tone, failed lines first', async () => {
  const j = { ok: true, group: true, summary: '2 changes', note: 'All good?', results: [
    { ok: true, summary: 'Turn off A', note: 'Paused.' }, { error: 'Meta refused the change', summary: 'Turn off B' }] };
  const part = partialOf(j);
  assert.equal(part.head, 'Partly applied: 1 of 2 went through.');
  assert.deepEqual(part.lines, ['Not done: Turn off B: Meta refused the change', 'Done: Turn off A. Paused.']);
  assert.equal(partialOf({ ok: true, group: true, results: [{ ok: true, summary: 'A' }] }), null);
  assert.equal(partialOf({ ok: true, note: 'x' }), null);
  realDoors({ 'ask.apply': j });
  const t = memThread();
  const a = answerOf('q', { answer: 'x', proposals: [{ id: 'a,b', group: true, summary: '2 changes', items: [{ summary: 'A' }, { summary: 'B' }] }] });
  const r = await t.decide(a, 'a,b', true);
  assert.equal(r.ok, true); assert.equal(r.partial, true); assert.equal(r.tone, 'warn');
  assert.match(r.words, /^Partly applied: 1 of 2 went through\. Not done: Turn off B/);
  assert.equal(a.proposals[0].state, 'partial');
  assert.equal(a.proposals[0].note.split('\n')[1], 'Not done: Turn off B: Meta refused the change');
  assert.match(src('pages/ask/panel.js'), /p\.state === 'partial'\) foot = h\('p', \{ class: 'ask-p-st warn' \}/);
  setWriter(null); setReader(null);
});

await ok('REVIEW 3: one thread per brand: an answer that lands after a brand switch saves to the brand it was asked on', async () => {
  await useFixtures();
  setReader(async () => ({}));            /* not sample: the writer below answers */
  let release;
  const writes = [];
  setWriter(async (name, body) => { writes.push(body.question); return body.question === 'Slow' ? new Promise(r => { release = () => r({ answer: 'NL answer' }); }) : { answer: 'CK answer' }; });
  saveSetting(threadKey(NL), null); saveSetting(threadKey(CK), null);
  const nl = threadOf(NL), ck = threadOf(CK);
  assert.equal(threadOf(NL), nl, 'the same thread for the same brand');
  const slow = nl.t.ask('Slow');
  await new Promise(r => setTimeout(r, 5));
  assert.equal(nl.t.busy, true); assert.equal(nl.t.pending, 'Slow');
  assert.equal(ck.t.busy, false, 'the busy guard is per brand');
  await ck.t.ask('Fast');
  release(); await slow;
  assert.deepEqual(settingNow(threadKey(NL), []).map(a => a.q), ['Slow']);
  assert.deepEqual(settingNow(threadKey(CK), []).map(a => a.q), ['Fast']);
  assert.deepEqual(writes, ['Slow', 'Fast']);
  assert.match(src('pages/ask/panel.js'), /const THREADS = new Map\(\)/);
  setWriter(null); setReader(null);
});

await ok('REVIEW 4: a second Apply while the first is in flight sends nothing and returns skipped', async () => {
  let release, n = 0;
  setReader(async () => ({}));
  setWriter(async () => { n++; return new Promise(r => { release = () => r({ ok: true, note: 'Done.' }); }); });
  const t = memThread();
  const a = answerOf('q', { answer: 'x', proposals: [{ id: 'p8', summary: 'Raise' }] });
  const first = t.decide(a, 'p8', true);
  await new Promise(r => setTimeout(r, 5));
  assert.deepEqual(await t.decide(a, 'p8', true), { skipped: true });
  assert.deepEqual(await t.decide(a, 'p8', false), { skipped: true });
  release(); await first;
  assert.equal(n, 1);
  const panel = src('pages/ask/panel.js');
  assert.match(panel, /if \(inFlight\.has\(p\.id\) \|\| p\.state !== 'open'\) return;/);
  assert.match(panel, /if \(r\.skipped\) return;/);
  setWriter(null); setReader(null);
});

await ok('REVIEW 5: an answer slower than the timeout is an error card and frees the thread; progress is never kept', async () => {
  const t = createThread({ send: () => new Promise(() => {}), apply: async () => ({}), timeoutMs: 20 });
  const a = await t.ask('Hello?');
  assert.equal(a.error, true);
  assert.deepEqual(a.lines, [NO_ANSWER]);
  assert.equal(NO_ANSWER, 'No answer came back. Try again.');
  assert.equal(t.busy, false); assert.equal(t.pending, null);
  const reads = src('pages/ask/reads.js');
  assert.match(reads, /readNoStore\('\/api\/ask\/progress\?id='/);
  assert.doesNotMatch(reads, /\bread\(/);
  const panel = src('pages/ask/panel.js');
  assert.match(panel, /if \(pr\.done\) return;/);
  assert.match(panel, /const run = \+\+T\.run;/, 'a new loop retires the old one');
  assert.match(panel, /THREADS\.forEach\(stopPoll\)/, 'close stops every loop');
});

await ok('REVIEW 6: the panel closes on lx:unauthorized and sign out drops every ask.thread setting', async () => {
  await useFixtures();
  for (const b of session().brands) saveSetting(threadKey(b.id), [{ q: 'x', lines: ['y'] }]);
  saveSetting(threadKey(null), [{ q: 'x', lines: ['y'] }]);
  dropThreads();
  for (const b of session().brands) assert.equal(settingNow(threadKey(b.id), null), null, b.id);
  assert.equal(settingNow(threadKey(null), null), null);
  assert.match(src('pages/ask/panel.js'), /addEventListener\('lx:unauthorized', \(\) => closeAsk\(\)\)/);
  assert.match(src('app.js'), /async function signOut\(\) \{\s*try \{ \(await import\('\.\/pages\/ask\/panel\.js'\)\)\.dropThreads\(\); \} catch \{\}/);
});

await ok('REVIEW 7: the page name comes from the route, not the tab title, so it is right as soon as the route moves', () => {
  assert.equal(pageTitle({ line: 'ads', tab: 'meta' }), 'Ads > Meta');
  assert.equal(pageTitle({ line: 'home', tab: 'index' }), 'Home');
  assert.equal(pageTitle({ line: 'plan', tab: 'pace' }), 'Plan > Pace');
  assert.equal(pageTitle(null), '');
  const panel = src('pages/ask/panel.js');
  assert.match(panel, /title: pageTitle\(route\)/);
  assert.doesNotMatch(panel, /document\.title/);
  assert.match(panel, /addEventListener\('lx:range', onRoute\)/);
});

await ok('a person swap (forgetThreads): an answer still on its way for the person before never saves under the new person', async () => {
  await useFixtures();
  setReader(async () => ({}));
  let release;
  setWriter(async () => new Promise(r => { release = () => r({ answer: 'for A' }); }));
  setUser('a@example.com'); saveSetting(threadKey(NL), null);
  const old = threadOf(NL);
  const slow = old.t.ask('From A');
  await new Promise(r => setTimeout(r, 5));
  forgetThreads();                     // app.js keysWatcher forget(): B signed in in another tab
  setUser('b@example.com'); saveSetting(threadKey(NL), null);
  release(); await slow;
  assert.equal(old.dead, true);
  assert.deepEqual(settingNow(threadKey(NL), []), [], 'nothing of A under B');
  assert.notEqual(threadOf(NL), old, 'B starts a new thread');
  /* a live thread still saves */
  setWriter(async () => ({ answer: 'for B' }));
  await threadOf(NL).t.ask('From B');
  assert.deepEqual(settingNow(threadKey(NL), []).map(a => a.q), ['From B']);
  saveSetting(threadKey(NL), null); setUser(null); setWriter(null); setReader(null);
});

done('ask');
