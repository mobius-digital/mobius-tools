// node tests/meetings-v7.mjs (from profit/v6). Meetings on the v7 look: the clock in words (left, over, paused, the
// step's minutes), Start / Pause / Resume / Reset keep the v6 setting shape, the stepper (done, current, "Step 3 of 9"),
// the answer line, the Past meetings rows (length from the recording or the clock, what was filed, still open), the
// chips, and the handoffs: v6 never loads a v7 file, every v7 rule sits under the v7 switch, writes and the poll are
// the same code.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { clock7State, clockStart, clockPause, clockReset, stepRow, answerLine, filed, stillOpen, filedWords, pastRows7, filterRows7, pastAnswer, byApp, ranSteps, platSplit, quietRec, whoWord, recFiledWord } from '../pages/meetings/meet7-model.js';
import { steps, pastList } from '../pages/meetings/model.js';
import { APP_NAME } from '../config.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = f => fs.readFileSync(path.join(ROOT, 'pages', 'meetings', f), 'utf8');
let pass = 0, fail = 0;
const ok = async (name, fn) => { try { await fn(); pass++; console.log('ok   ' + name); } catch (e) { fail++; console.log('FAIL ' + name + '\n     ' + String(e.message).split('\n').join('\n     ')); } };
const T0 = Date.parse('2026-12-07T15:00:00Z');
const iso = ms => new Date(ms).toISOString();

await ok('the clock in words: planned, left, over (in words), and the step against its share', () => {
  const idle = clock7State({ min: 60 }, { steps: 9, now: T0 });
  assert.equal(idle.mode, 'idle'); assert.equal(idle.big, '60 min planned'); assert.equal(idle.sub, 'Not started'); assert.equal(idle.fill, 0);
  const run = clock7State({ min: 60, at: iso(T0 - 18 * 60e3) }, { steps: 9, now: T0, stepSince: T0 - 4 * 60e3 });
  assert.equal(run.mode, 'run'); assert.equal(run.big, '42 min left'); assert.equal(run.sub, '18 of 60 min used');
  assert.equal(run.step, '4 min on this step, about 7 planned'); assert.equal(run.stepOver, false);
  assert.ok(Math.abs(run.fill - 0.3) < 1e-9); assert.equal(run.ticks.length, 8);
  const over = clock7State({ min: 30, at: iso(T0 - 36 * 60e3) }, { steps: 3, now: T0, stepSince: T0 - 20 * 60e3 });
  assert.equal(over.over, true); assert.equal(over.big, '6 min over'); assert.equal(over.stepOver, true);
  assert.equal(clock7State({ min: 30, at: iso(T0 - 30 * 60e3 - 5e3) }, { now: T0 }).big, '1 min over', 'never "0 min over"');
  assert.equal(clock7State({ min: 60, at: iso(T0 - 4 * 3600e3) }, { now: T0 }).mode, 'idle', 'a start from an earlier call is not running (model.js rule)');
  assert.equal(clock7State({ min: 999 }, { now: T0 }).min, 60, 'only the CLOCK_MINUTES choices');
});
await ok('Start, Pause, Resume and Reset keep { at, min } (v6 reads it) and add held while paused', () => {
  let v = { min: 45, at: null };
  v = clockStart(v, T0); assert.equal(v.at, iso(T0)); assert.equal(v.min, 45);
  v = clockPause(v, T0 + 10 * 60e3); assert.equal(v.at, null); assert.equal(v.held, 10 * 60e3);
  const held = clock7State(v, { now: T0 + 50 * 60e3 }); assert.equal(held.mode, 'held'); assert.equal(held.big, '35 min left', 'paused time does not run'); assert.match(held.sub, /paused/);
  v = clockStart(v, T0 + 50 * 60e3); assert.equal(Date.parse(v.at), T0 + 40 * 60e3, 'resume counts the minutes already run');
  assert.equal(clock7State(v, { now: T0 + 52 * 60e3 }).used, 12);
  assert.deepEqual(clockPause({ min: 45, at: null }, T0), { min: 45, at: null }, 'pausing a stopped clock changes nothing');
  assert.deepEqual(clockReset(v, 'client'), { min: 45, at: null, held: null });
  assert.equal(clockReset({}, 'client').min, 30);
});
await ok('the stepper: steps before the current one are done, the current one is marked, "Step 3 of 9"', () => {
  const list = steps('team', [{ act_id: 'a', name: 'Alpha' }, { act_id: 'b', name: 'Beta' }]);
  const r = stepRow(list, 'beta');
  assert.equal(r.count, 'Step 3 of 5');
  assert.deepEqual(r.items.map(x => x.state), ['done', 'done', 'now', 'ahead', 'ahead']);
  assert.deepEqual(r.items.map(x => x.cur), [false, false, true, false, false]);
  const f = stepRow(list, 'finish', { finished: true });
  assert.ok(f.items.every(x => x.state === 'done'), 'a finished call: every step done'); assert.equal(f.items[4].cur, true);
  assert.equal(stepRow(list, 'nope').index, 0);
});
await ok('the stepper with the saved marks: only the steps the meeting moved past are done, a jump back clears nothing', () => {
  const list = steps('team', [{ act_id: 'a', name: 'Alpha' }, { act_id: 'b', name: 'Beta' }]);
  const r = stepRow(list, 'alpha', { done: new Set(['scoreboard', 'beta']) });
  assert.deepEqual(r.items.map(x => x.state), ['done', 'now', 'done', 'ahead', 'ahead']);
  const j = stepRow(list, 'agency', { done: new Set(['scoreboard']) });
  assert.deepEqual(j.items.map(x => x.state), ['done', 'ahead', 'ahead', 'now', 'ahead'], 'skipped steps are not ticked');
});
await ok('the answer line: where we are and the time, in plain words', () => {
  const list = steps('team', [{ act_id: 'a', name: 'Alpha' }]);
  assert.equal(answerLine({ list, currentId: 'alpha', clock: clock7State({ min: 45 }, { now: T0 }) }), 'Step 2 of 4, Alpha. 45 min planned, the clock is not started.');
  assert.equal(answerLine({ list, currentId: 'alpha', clock: clock7State({ min: 45, at: iso(T0 - 27 * 60e3) }, { now: T0 }) }), 'Step 2 of 4, Alpha. 18 min left of 45.');
  assert.equal(answerLine({ list, currentId: 'alpha', clock: clock7State({ min: 45, at: iso(T0 - 50 * 60e3) }, { now: T0 }) }), 'Step 2 of 4, Alpha. 5 min over the 45 planned.');
  assert.equal(answerLine({ finished: true, made: 'Alpha: 2 tasks' }), 'Finished. Alpha: 2 tasks.');
});
await ok('Past rows: what Finish filed, still open by the same words, length from the recording, else the clock', () => {
  const result = { brands: [{ brand_id: 'a', name: 'Alpha', tasks: [{ text: 'Cut the video' }, { text: 'Bad', error: 'x' }], asks: [{ text: 'Photos' }], report: { period_start: '2026-11-23' } }], agency: { brand_id: '', tasks: [{ text: 'Send the calendar' }], asks: [] }, warnings: [] };
  const f = filed(result);
  assert.equal(f.tasks, 2); assert.equal(f.asks, 1); assert.equal(f.total, 3); assert.equal(filedWords(f), '2 tasks, 1 client ask');
  assert.equal(stillOpen(f.texts, [{ act_id: 'a', text: 'cut the video ' }, { act_id: 'zz', text: 'Send the calendar' }]), 2);
  assert.equal(filedWords(null), 'Not read'); assert.equal(filedWords(filed({})), 'Nothing filed');
  const calls = [
    { id: 'monday:2026-11-23', kind: 'monday', act_id: '', date: '2026-11-23', status: 'finished', finished_by: 'sam@example.com', finished_at: '2026-11-23T16:00:00Z', meeting_id: 'm1' },
    { id: 'client:b:2026-11-26', kind: 'client', act_id: 'b', date: '2026-11-26', status: 'finished', finished_by: 'sam@example.com', finished_at: '2026-11-26T16:00:00Z' },
    { id: 'monday:2026-11-16', kind: 'monday', act_id: '', date: '2026-11-16', status: 'finished', finished_at: '2026-11-16T16:00:00Z' },
  ];
  const recs = [{ id: 'm1', duration: 47, date: '2026-11-23' }, { id: 'm9', title: 'Kickoff', date: '2026-11-20', duration: 30, made: { tasks: 1, asks: 0 } }];
  const detail = new Map([['monday:2026-11-23', { ...calls[0], result, state: { brands: { a: {}, c: {} } } }], ['client:b:2026-11-26', { ...calls[1], result: { brands: [{ brand_id: 'b', tasks: [], asks: [] }] } }]]);
  const clocks = new Map([['client:b:2026-11-26', { at: '2026-11-26T15:25:00Z', min: 30 }]]);
  const rows = pastRows7(pastList(calls, recs), { detail, recordings: recs, clocks, open: [{ act_id: 'a', text: 'Cut the video' }] });
  const by = id => rows.find(r => r.id === id);
  assert.equal(by('monday:2026-11-23').minutes, 47); assert.equal(by('monday:2026-11-23').lengthFrom, 'recording');
  assert.equal(by('client:b:2026-11-26').minutes, 35); assert.equal(by('client:b:2026-11-26').lengthFrom, 'clock');
  assert.equal(by('monday:2026-11-16').minutes, null, 'no recording, no clock: not kept'); assert.equal(by('monday:2026-11-16').filed, null, 'a call that did not open is not counted');
  assert.equal(by('monday:2026-11-23').open, 1);
  assert.deepEqual(by('monday:2026-11-23').acts.sort(), ['a', 'c']);
  assert.equal(by('m9').minutes, 30); assert.equal(by('m9').filed.tasks, 1);
  assert.equal(rows[0].id, 'client:b:2026-11-26', 'newest first');
  assert.deepEqual(filterRows7(rows, { type: 'team' }).map(r => r.id), ['monday:2026-11-23', 'monday:2026-11-16']);
  assert.deepEqual(filterRows7(rows, { type: 'client' }).map(r => r.id), ['client:b:2026-11-26']);
  assert.deepEqual(filterRows7(rows, { type: 'recording' }).map(r => r.id), ['m9']);
  assert.deepEqual(filterRows7(rows, { brand: 'a' }).map(r => r.id), ['monday:2026-11-23'], 'a team meeting matches each brand it covered');
  /* the line covers every meeting listed and agrees with the rows: a row with open work makes it say so */
  assert.equal(pastAnswer(rows, d => d), '4 meetings, 3 tasks and 1 client ask filed, 1 still open.');
  assert.equal(pastAnswer(rows.filter(r => r.id !== 'monday:2026-11-23'), d => d), '3 meetings, 1 task filed, none still open.');
  assert.equal(pastAnswer([{ type: 'call', filed: { tasks: 2, asks: 0, total: 2 }, open: null }]), '1 meeting, 2 tasks filed, open tasks did not load.');
  assert.equal(pastAnswer([{ type: 'call', filed: null, open: null }]), '1 meeting, nothing filed yet.');
  assert.match(pastAnswer([]), /No finished meeting yet/);
  /* 2026-12-06 audit C-22: All folds recordings that filed nothing; the Recordings chip still lists them */
  const quiet = [...rows, { id: 'm5', type: 'recording', with: [], filed: null, acts: [] }];
  assert.equal(quietRec(quiet.find(r => r.id === 'm5')), true); assert.equal(quietRec(by('m9')), false);
  assert.ok(!filterRows7(quiet, { fold: true }).some(r => r.id === 'm5'), 'All folds it');
  assert.ok(filterRows7(quiet, { type: 'recording', fold: true }).some(r => r.id === 'm5'), 'Recordings still shows it');
  assert.equal(whoWord({ type: 'call', who: 'sam@example.com' }, w => w.split('@')[0]), 'Finished by sam');
  assert.equal(whoWord({ type: 'recording', with: ['Justin Lee'] }), 'Justin Lee');
  assert.equal(whoWord({ type: 'recording', with: [] }), 'Team only');
  /* review of #546: a recording not read yet, or that failed, is never folded away and says so */
  const failed = { id: 'm6', type: 'recording', status: 'error', with: [], filed: null, acts: [] };
  assert.equal(quietRec(failed), false); assert.ok(filterRows7([failed], { fold: true }).length === 1);
  assert.equal(recFiledWord(failed), 'Could not read it'); assert.equal(recFiledWord({ status: 'new' }), 'Not read yet');
  const past = src('past7.js');
  assert.ok(!/Not kept|60 days of recordings|label: 'Finished by', fmt/.test(past), 'plain labels on the list');
});
await ok('handoffs: v6 never loads a v7 file; the call screen keeps its writes, the 4s poll and Finish', () => {
  const m = src('meeting.js'), p = src('past.js');
  assert.match(m, /if \(isV7\(\)\) addStyles\('mt7-css', MEET7_CSS\)/);
  assert.match(p, /if \(isV7\(\)\) \{[^\n]*import\('\.\/past7\.js'\)/);
  assert.match(m, /const POLL_MS = 4000/); assert.match(m, /write\('calls\.state', \{ id: C\.call\.id, ops \}\)/); assert.match(m, /write\('calls\.finish', \{ id: C\.call\.id, v6: true \}\)/);
  assert.equal((m.match(/write\('calls\.state'/g) || []).length, 1, 'one save path, shared by both looks');
  const p7 = src('past7.js');
  for (const w of ['meetings.pull', 'meetings.keep']) assert.ok(p7.includes(`write('${w}'`), w);
  assert.ok(!/write\('calls\./.test(p7), 'Past meetings writes no call (read only)');
});
await ok('v7 CSS: the call screen layer is scoped under html[data-look="v7"]; no text under 12px; focus is the ring; hover only where it hovers', () => {
  const { MEET7_CSS } = { MEET7_CSS: src('meeting7-css.js') };
  const callPart = MEET7_CSS.split('/* ---------- Past meetings')[0];
  const rules = callPart.split('`')[1].split('\n').filter(l => /\{/.test(l) && !/^\s*@media|^\s*\}/.test(l) && !/^\s*\/\*/.test(l));
  for (const l of rules) assert.ok(l.includes('${S}'), 'unscoped: ' + l.trim().slice(0, 80));
  assert.ok(src('meeting7-css.js').includes('const S = \'html[data-look="v7"] .mt7\''));
  const sizes = [...MEET7_CSS.matchAll(/font-size:\s*(\d+(?:\.\d+)?)px/g)].map(x => +x[1]);
  assert.ok(sizes.every(n => n >= 12), 'a size under 12px: ' + sizes.join(','));
  assert.ok(!/outline:\s*2px/.test(MEET7_CSS), 'focus uses box-shadow: var(--focus)');
  assert.ok(MEET7_CSS.includes('prefers-reduced-motion'));
  const hovers = MEET7_CSS.split('\n').filter(l => /:hover/.test(l) && !/@media \(hover: hover\)/.test(l) && !/background: none/.test(l));
  assert.deepEqual(hovers, [], 'a hover outside @media (hover: hover)');
});
await ok('review fixes: scoreboard stacks under 1100px, decided blocks cap near 60ch, the stepper fades and follows the step, Past meetings shows what was decided', () => {
  const css = src('meeting7-css.js'), m = src('meeting.js'), p7 = src('past7.js');
  const tablet = css.split('@media (max-width: 1099px) {')[1].split(/\r?\n\}/)[0];
  assert.match(tablet, /\.mt-sb thead \{ display: none; \}/, 'the scoreboard drops its header row under 1100px');
  assert.match(tablet, /\.mt-sb tr \{ display: flex; flex-wrap: wrap;/, 'and stacks each brand like the phone');
  assert.match(css, /\.mt7-dec-g \{ display: grid; grid-template-columns: repeat\(auto-fit, minmax\(min\(100%, 280px\), 60ch\)\)/);
  assert.match(css, /\.mt7-steps\.fade-r \{ --fr:/); assert.match(m, /classList\.toggle\('fade-r'/);
  assert.match(m, /const row = v7 \? pillsEl\.querySelector\('\.mt7-steps'\) : pillsEl/, 'v7 scrolls the list that actually scrolls');
  assert.match(m, /t === 'Read drafted' \? 'Summary drafted' : t === 'Drafted' \? 'Report drafted'/, 'one wording per report state (2026-12-06 audit C-48)');
  assert.match(p7, /key: 'openN'[^\n]*keep: true/, 'Still open stays on the phone');
  assert.match(p7, /class: 'mt7p-open warn' \}, ic\('clock'\)/);
  assert.match(p7, /'Nothing filed yet'/); assert.match(p7, /function firstDecided/);
  assert.match(css, /tr:has\(\.mt7p-name\.work\)[^\n]*var\(--ember\)/, 'ember on the rows with open work');
  assert.match(css, /\.mt7p \.l7-tbl tbody th \{[^}]*padding-block: 10px/);
  assert.match(css, /@media \(max-width: 599px\) \{ \.mt7p-list tbody tr/, 'the phone name line stays');
});
await ok('copy: no em dash, no exclamation mark, the product name never typed', () => {
  for (const f of ['meet7-model.js', 'clock7.js', 'past7.js', 'meeting7-css.js']) {
    const s = src(f);
    assert.ok(![8211, 8212].some(c => s.includes(String.fromCharCode(c))), f + ' has a dash');
    assert.ok(!/'[^'\n]*[a-z]![^'\n]*'/i.test(s), f + ' has an exclamation mark in a string');
    assert.ok(!s.includes(APP_NAME), f + ' types the product name');
  }
});

await ok('2026-12-06 audit C-18: a call the app closed says Not run; only steps with typed lines count as done', () => {
  assert.equal(byApp(APP_NAME + ' (finished at noon)'), true); assert.equal(byApp('sam@example.com'), false); assert.equal(byApp(''), false);
  const BR = [{ act_id: 'brand_a', name: 'Alpha' }, { act_id: 'brand_b', name: 'Beta' }];
  const list = steps('team', BR);
  const st = { brands: { brand_a: { jobs: [{ rid: '1', text: 'Hooks' }] }, brand_b: { client: '   ', jobs: [{ rid: '2', text: 'gone', on: false }] } } };
  const ran = ranSteps(st, list);
  assert.deepEqual([...ran], ['alpha'], 'a blank box or a removed row is not a run step');
  const row = stepRow(list, 'scoreboard', { finished: true, ran });
  assert.deepEqual(row.items.map(i => i.state), ['notrun', 'done', 'notrun', 'notrun', 'notrun']);
  assert.deepEqual(stepRow(list, 'scoreboard', { finished: true }).items.map(i => i.state), ['done', 'done', 'done', 'done', 'done'], 'a person pressed Finish: every step done');
  assert.ok(ranSteps({ news: 'New store' }, list).has('agency'));
  assert.equal(answerLine({ list, finished: true, app: APP_NAME }), 'Not run. ' + APP_NAME + ' closed it and nothing was decided.');
  assert.match(answerLine({ list, finished: true, made: 'Alpha: 1 task', app: APP_NAME }), new RegExp('^Not run\\. ' + APP_NAME + ' closed it, nobody pressed Finish\\. Typed before then: Alpha: 1 task\\.$'));
  const m = src('meeting.js');
  assert.match(m, /pill\('warn', 'Not run, closed by ' \+ APP_NAME \+ ' '/);
  assert.match(src('clock7.js'), /', not run'/);
});
await ok('2026-12-06 audit C-20: By platform Total is the sum of its rows; new customers said once for the store; no empty column', () => {
  /* Dartee shape: Meta + Google credited more than the store took */
  const sr = { rows: [{ id: 'meta', label: 'meta', spend: 9000, sales: 38926, roas: 4.3 }, { id: 'google', label: 'google', spend: 3000, sales: 18927, roas: 6.3 }, { id: 'extra', label: 'Custom', spend: 120, sales: null }], over: 1625 };
  const p = platSplit(sr);
  assert.equal(p.total.sales, 57853, 'Meta + Google, never the store figure');
  assert.equal(p.total.spend, 12120);
  assert.equal(p.rows[2].label, 'Other spend, typed into Triple Whale');
  assert.equal(p.over, 1625);
  /* the store took more: the remainder row is part of the sum, so the total is the store */
  const q = platSplit({ rows: [{ id: 'meta', spend: 100, sales: 300 }, { id: 'amazon', spend: 50, sales: 90, outside: true }, { id: 'direct', remainder: true, spend: null, sales: 700 }] });
  assert.equal(q.total.sales, 1000, 'Amazon marketplace is listed, never totaled'); assert.equal(q.total.spend, 150); assert.equal(q.outside, 'Amazon ads');
  assert.equal(q.rows[2].label, 'Not credited to an ad');
  const m = src('meeting.js');
  assert.match(m, /New customers are not split by platform: /);
  assert.doesNotMatch(m, /Platform reports/, 'no empty Platform reports column on a meeting');
});
await ok('2026-12-06 audit C-19 and C-21: the strategist rides under the brand name; a brand with no report gets one line across the numbers', () => {
  const m = src('meeting.js');
  assert.match(m, /\['Brand', title\('store_sales'\), 'vs last week'/, 'no Strategist column');
  assert.match(m, /h\('small', \{ class: 'c-strat' \}, b\.strat\)/);
  assert.match(m, /cells\[0\]\.colSpan = 6/);
  assert.match(m, /No numbers yet: this week\\'s report is not made/);
});
await ok('2026-12-06 audit C-8: the Client call picker opens the call itself, and waits for the brands when the address names one', () => {
  const m = src('meeting.js');
  const pick = m.slice(m.indexOf('function pickBrand()'), m.indexOf('/* ---------- head, pills, foot'));
  assert.match(pick, /e\.preventDefault\(\);\s*setParam\('brand', b\.slug\);\s*restart\(\);/);
  const start = m.slice(m.indexOf('if (isClient) {'), m.indexOf('C.act = b.id;'));
  assert.match(start, /window\.addEventListener\('lx:query', onQuery\);/, 'the listener is on before the picker returns');
  assert.match(start, /onSession\(/);
});

/* walk Dec 6 2026 (a Sunday): Team meeting read "week of Nov 23 to 29, Not run, closed by" the app. Checked, not a bug:
   the worker opens the call of this week's Monday (callscreen.js mondayOf, Central date) and that call reviews the
   last FULL week before it. On Sunday Dec 6 that is the Nov 30 call, which reviewed Nov 23 to 29 and nobody ran; the
   call reviewing Nov 30 to Dec 6 opens Monday Dec 7. This pins the page's label to the worker's row on both days. */
await ok('walk Dec 6: the week label matches the call the worker opens (Sunday = last Monday\'s call, Monday = the new one)', () => {
  const m = src('meeting.js');
  const ahSrc = fs.readFileSync(path.join(ROOT, '..', '..', 'account-health', 'worker', 'src', 'callscreen.js'), 'utf8');
  const addDays = (s, n) => { const d = new Date(s + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const lastMonday = new Function('addDays', 'return ' + /const lastMonday = (s => [^\n]+);/.exec(m)[1])(addDays);
  const mondayOf = new Function('return ' + /const mondayOf = (ymd => [^\n]+);/.exec(ahSrc)[1])();
  for (const [today, call, from] of [['2026-12-06', '2026-11-30', '2026-11-23'], ['2026-12-07', '2026-12-07', '2026-11-30'], ['2026-12-01', '2026-11-30', '2026-11-23']]) {
    assert.equal(mondayOf(today), call, 'the call row on ' + today);
    assert.equal(lastMonday(today), from, 'the reviewed week on ' + today);
    assert.equal(addDays(mondayOf(today), -7), lastMonday(today), 'the label is the week before the call');
  }
});

console.log(`meetings-v7: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
