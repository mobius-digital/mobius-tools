// node tests/v7tables.mjs (from profit/v6). The v7 campaign tables (the plan, step 3, the new look only): rows carry
// numbers only (no bars, goal ticks or sparklines in v7; the old look keeps its own), the goal read as words on the
// number, the switch and the inline budget only for someone who may write, the 50% confirm, the exact meta.check /
// meta.write and google.check / google.write bodies through the existing doors, Undo, and the sample world (nothing sent).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { useFixtures, ok, done, NL, SS } from './_fixtures.mjs';

/* a tiny DOM, enough for h(), the cells and a toast */
class El {
  constructor(tag) { this.tagName = String(tag).toUpperCase(); this.attrs = {}; this.children = []; this.style = { setProperty: (k, v) => { this.style[k] = v; } }; this.dataset = {}; this.listeners = {}; this.parent = null; this.disabled = false; this.value = '';
    const cls = new Set(); this.classList = { add: c => cls.add(c), remove: c => cls.delete(c), toggle: c => (cls.has(c) ? cls.delete(c) : cls.add(c)), contains: c => cls.has(c) || (this.attrs.class || '').split(' ').includes(c) }; }
  setAttribute(k, v) { this.attrs[k] = String(v); if (k === 'value') this.value = String(v); }
  getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
  removeAttribute(k) { delete this.attrs[k]; }
  append(...k) { k.forEach(c => { if (c && c.nodeType === 1) c.parent = this; }); this.children.push(...k.filter(c => c != null)); }
  prepend(...k) { this.children.unshift(...k); }
  replaceChildren(...k) { this.children.forEach(c => { if (c && c.nodeType === 1) c.parent = null; }); this.children = []; this.append(...k); }
  remove() { if (this.parent) this.parent.children = this.parent.children.filter(c => c !== this); this.parent = null; }
  contains(n) { for (let x = n; x; x = x.parent) if (x === this) return true; return false; }
  get isConnected() { return true; }
  addEventListener(t, f) { (this.listeners[t] = this.listeners[t] || []).push(f); }
  async fire(t, e = {}) { for (const f of (this.listeners[t] || []).slice()) await f({ stopPropagation() {}, preventDefault() {}, target: this, ...e }); }
  focus() {} select() {} getBoundingClientRect() { return { left: 0, right: 0, top: 0, bottom: 0, width: 0, height: 0 }; }
  get nodeType() { return 1; }
  set innerHTML(v) { this._html = String(v); }
  get innerHTML() { return this._html || ''; }
  get content() { return { firstChild: new El('svg') }; }
  insertBefore(n) { this.append(n); } appendChild(n) { this.append(n); return n; }
  set textContent(v) { this.children = [{ nodeType: 3, text: String(v) }]; }
  get textContent() { return this.children.map(c => (c && c.nodeType === 1 ? c.textContent : c ? c.text || '' : '')).join(''); }
  get className() { return this.attrs.class || ''; }
  set className(v) { this.attrs.class = v; }
  all(fn) { const out = []; const walk = n => n.children.forEach(c => { if (c && c.nodeType === 1) { if (fn(c)) out.push(c); walk(c); } }); walk(this); return out; }
  querySelector(sel) { return this.all(c => (sel.startsWith('.') ? c.className.split(' ').includes(sel.slice(1)) : c.tagName === sel.toUpperCase()))[0] || null; }
  querySelectorAll() { return []; }
  closest() { return null; }
}
globalThis.document = { createElement: t => new El(t), createElementNS: (ns, t) => new El(t), createTextNode: t => ({ nodeType: 3, text: t }), getElementById: () => null, body: new El('body'), head: new El('head'), documentElement: new El('html'), addEventListener() {}, removeEventListener() {}, contains: () => true, activeElement: null };
globalThis.requestAnimationFrame = f => setTimeout(f, 0);
globalThis.innerWidth = 1440; globalThis.innerHeight = 900; globalThis.addEventListener = () => {}; globalThis.removeEventListener = () => {};

await useFixtures();
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const { session } = await import('../session.js');
const { setWriter, WRITES } = await import('../write.js');
const M = await import('../pages/ads/v7-model.js');
const T = await import('../pages/ads/v7-table.js');
const W = await import('../pages/ads/v7-write.js');
const { sampleWrite, sampleGoogle, resetSample } = await import('../pages/ads/write-sample.js');
const nl = () => session().brands.find(b => b.id === NL);
const ss = () => session().brands.find(b => b.id === SS);
const json = v => JSON.parse(JSON.stringify(v));
const tick = () => new Promise(r => setTimeout(r, 0));
function recorder(answers = {}) {
  const seen = [];
  setWriter(async (name, body) => { seen.push({ name, body: json(body) }); const a = answers[name]; return typeof a === 'function' ? a(body, seen) : a || { ok: true }; });
  return seen;
}
const byCls = (el, c) => el.all(n => n.className.split(' ').includes(c));

/* ---------- the pure rules ---------- */
await ok('the goal read is words on the number: under or over, a met goal or no goal reads nothing', () => {
  assert.deepEqual(M.goalTone(1.8, 2.2), { tone: 'under', word: 'under' });
  assert.deepEqual(M.goalTone(2.6, 2.2), { tone: 'met', word: null });
  assert.deepEqual(M.goalTone(42, 35, true), { tone: 'under', word: 'over' });
  assert.deepEqual(M.goalTone(30, 35, true), { tone: 'met', word: null });
  assert.deepEqual(M.goalTone(2, null), { tone: null, word: null });
  assert.deepEqual(M.goalTone(null, 2), { tone: null, word: null });
});
await ok('a typed budget: dollars and cents, commas and $ allowed, anything else refused', () => {
  assert.equal(M.parseAmount('$1,250'), 1250);
  assert.equal(M.parseAmount(' 900.5 '), 900.5);
  assert.equal(M.parseAmount('0'), null);
  assert.equal(M.parseAmount('-5'), null);
  assert.equal(M.parseAmount('12abc'), null);
  assert.equal(M.parseAmount(''), null);
});
await ok('the step: over 50% either way is big; the same amount is no change', () => {
  assert.equal(M.budgetStep(1000, '1500').big, false);
  assert.equal(M.budgetStep(1000, '1501').big, true);
  assert.equal(M.budgetStep(1000, '400').big, true);
  assert.equal(M.budgetStep(1000, '1200').pct, '+20%');
  assert.equal(M.budgetStep(1000, '1,000').same, true);
  assert.equal(M.budgetStep(1000, 'x').invalid, true);
});
await ok('the budget lives on a CBO campaign or an ABO ad set, never an ad or a set under a campaign budget', () => {
  const cbo = { level: 'campaign', budget: 1500 }, abo = { level: 'campaign', budget: null };
  assert.equal(M.carriesBudget(cbo), true);
  assert.equal(M.carriesBudget(abo), false);
  assert.equal(M.carriesBudget({ level: 'adset', budget: 100 }, abo), true);
  assert.equal(M.carriesBudget({ level: 'adset', budget: 100 }, cbo), false);
  assert.equal(M.carriesBudget({ level: 'ad', budget: 100 }, abo), false);
  assert.equal(M.carriesBudget({ level: 'adset', budget: 0 }, abo), false);
});
await ok('the switch reads Meta and Google statuses; archived, deleted or removed rows get none', () => {
  assert.deepEqual(M.switchState('ACTIVE'), { can: true, on: true });
  assert.deepEqual(M.switchState('ENABLED'), { can: true, on: true });
  assert.deepEqual(M.switchState('PAUSED'), { can: true, on: false });
  assert.equal(M.switchState('ARCHIVED').can, false);
  assert.equal(M.switchState('REMOVED').can, false);
  assert.equal(M.canSwitch({ level: 'ad', status: 'DELETED' }), false);
});
await ok('only someone who may write sees the controls: never a client, See as client, a viewer, a hands off brand or a failed list', () => {
  const s = session();
  assert.equal(M.controlsFor(s, nl()), true);
  assert.equal(M.controlsFor({ ...s, role: 'team', me: { ...s.me, role: 'team' } }, nl()), true);
  assert.equal(M.controlsFor({ ...s, role: 'client' }, nl()), false);
  assert.equal(M.controlsFor({ ...s, asClient: true }, nl()), false);
  assert.equal(M.controlsFor({ ...s, me: { ...s.me, access: 'viewer' } }, nl()), false);
  assert.equal(M.controlsFor(s, ss()), false, 'Summit Sticks is hands off');
  assert.equal(M.controlsFor(s, nl(), { failed: true }), false);
});
await ok('the client line is plain words, no dashes', () => {
  assert.equal(M.clientWhy({ kind: 'pause', level: 'adset', name: 'Wedges | Broad' }), 'Turned off the ad set "Wedges | Broad".');
  assert.equal(M.clientWhy({ kind: 'budget', level: 'campaign', name: 'BFCM 2026', from: 1500, to: 1800 }), 'Raised the daily budget on the campaign "BFCM 2026" from $1,500 to $1,800 a day.');
  assert.equal(M.clientWhy({ kind: 'budget', level: 'campaign', name: 'X', from: 100, to: 80.5, platform: 'Google' }), 'Lowered the daily budget on the Google campaign "X" from $100 to $80.50 a day.');
  for (const k of ['pause', 'resume', 'budget']) assert.doesNotMatch(M.clientWhy({ kind: k, level: 'ad', name: 'a', from: 1, to: 2 }), /\u2014|\u2013/);
});
await ok('Google bodies: pause, resume and budget only, the dry run marked, undo is the write back', () => {
  const row = { id: 20240001 };
  assert.deepEqual(M.googleBody(NL, row, 'pause', { dry: true }), { act: NL, kind: 'pause', object: '20240001', dry: true });
  assert.deepEqual(M.googleBody(NL, row, 'budget', { amount: 450.005, expect: { budget: 400 } }), { act: NL, kind: 'budget', object: '20240001', amount: 450.01, expect: { budget: 400 } });
  /* 2026-12-02: the client line rides the real write only, never the dry run */
  assert.deepEqual(M.googleBody(NL, row, 'pause', { expect: { status: 'ENABLED' }, why: 'Turned off the Google campaign "X".' }), { act: NL, kind: 'pause', object: '20240001', expect: { status: 'ENABLED' }, client_why: 'Turned off the Google campaign "X".' });
  assert.equal(M.googleBody(NL, row, 'pause', { dry: true, why: 'x' }).client_why, undefined);
  assert.deepEqual(M.googleUndo(NL, row, { budget: 400 }), { act: NL, kind: 'budget', object: '20240001', amount: 400 });
  assert.deepEqual(M.googleUndo(NL, row, { status: 'ENABLED' }), { act: NL, kind: 'resume', object: '20240001' });
  assert.deepEqual(M.googleUndo(NL, row, { status: 'PAUSED' }), { act: NL, kind: 'pause', object: '20240001' });
  assert.equal(M.googleBudgetOk({ budget: 100, budgetShared: true }), false);
});
await ok('google.check and google.write are the existing /api/google/write route, no new one', () => {
  assert.deepEqual(json(WRITES['google.check']), json(WRITES['google.suffix']), 'the route google.suffix already sends to');
  assert.deepEqual(json(WRITES['google.write']), json(WRITES['google.suffix']));
  assert.equal(WRITES['google.write'].path, '/api/google/write');
  assert.match(src('write.js'), /KEEP_CACHE = new Set\(\[[^\]]*'google\.check'/, 'a dry run keeps the read cache');
});

/* ---------- the cells ---------- */
await ok('the switch: role switch, the state flips at once and comes back when the write does not land', async () => {
  let asked = null;
  const sw = T.onOff({ on: true, name: 'BFCM 2026', onToggle: async next => { asked = next; return false; } });
  assert.equal(sw.getAttribute('role'), 'switch');
  assert.equal(sw.getAttribute('aria-checked'), 'true');
  await sw.fire('click');
  assert.equal(asked, false);
  assert.equal(sw.getAttribute('aria-checked'), 'true', 'put back after a refusal');
  const sw2 = T.onOff({ on: false, name: 'x', onToggle: async () => true });
  await sw2.fire('click');
  assert.equal(sw2.getAttribute('aria-checked'), 'true');
});
await ok('the budget cell: Enter checks the typed amount, Escape cancels and sends nothing, a same amount sends nothing', async () => {
  const seen = [];
  const cell = T.budgetCell({ value: 1500, cur: 'USD', name: 'BFCM 2026', check: async amt => { seen.push(amt); return { big: false, lines: [], commit: async () => true }; } });
  const press = async (text, key) => {
    await cell.querySelector('.v7-bud').fire('click');
    const inp = cell.querySelector('INPUT'); inp.value = text;
    await inp.fire('keydown', { key });
    await tick();
  };
  await press('999', 'Escape');
  assert.deepEqual(seen, []);
  assert.ok(cell.querySelector('.v7-bud'), 'back to the number');
  await press('1,500', 'Enter');
  assert.deepEqual(seen, []);
  await press('1800', 'Enter');
  assert.deepEqual(seen, [1800]);
});
await ok('a big step asks first in whole dollars; Set writes once even on a double click', async () => {
  const realPop = await import('../kit/overlay.js');
  let commits = 0;
  const cell = T.budgetCell({ value: 700, cur: 'USD', name: 'x', check: async () => ({ big: true, lines: [], commit: async () => { commits++; await tick(); return true; } }) });
  await cell.querySelector('.v7-bud').fire('click');
  const inp = cell.querySelector('INPUT'); inp.value = '200';
  await inp.fire('keydown', { key: 'Enter' });
  await tick(); await tick();
  const cf = document.body.all(n => n.className.split(' ').includes('v7-cf')).pop();
  assert.ok(cf, 'the confirm opened');
  assert.match(cf.textContent, /\$700 to \$200 a day/, 'whole dollars in the headline');
  const [no, set] = cf.all(n => n.tagName === 'BUTTON');
  assert.match(set.textContent, /^Set \$200 a day$/);
  await set.fire('click'); await set.fire('click');
  await tick(); await tick();
  assert.equal(commits, 1);
  assert.ok(realPop.popover);
});
await ok('the goal number carries the word, never color alone', () => {
  const n = T.goalNum('2.12x', { tone: 'under', word: 'under' });
  assert.ok(n.className.includes('under'));
  assert.match(n.textContent, /2\.12x\s*under/);
  assert.equal(T.goalNum('2.6x', { tone: 'met' }).textContent, '2.6x');
});

/* ---------- the Meta writes (the same door as the Change sheet: meta.check then meta.write) ---------- */
const AD = { id: '9000000041', level: 'ad', name: 'Wedge spin', status: 'ACTIVE', spend: 400, roasShown: 1.5, age: 12 };
const SET = { id: '9000000040', level: 'adset', name: 'Wedges | Broad', status: 'ACTIVE', budget: 100, spend: 400, roasShown: 1.5, children: [AD] };
const ABO = { id: '9000000030', level: 'campaign', name: 'Evergreen | ABO', status: 'ACTIVE', budget: null, spend: 400, children: [SET] };
const opts = (extra = {}) => { const moved = []; return { moved, o: { brand: nl(), rows: [ABO], win: { days: 7 }, model: 'tw_last', goal: 2.2, goalCost: 35, editOpts: {}, onDone: e => moved.push(e), onUndo: e => moved.push({ undo: e }), ...extra } }; };

await ok('a switch writes meta.check (dry) then meta.write with the client line and the expected before', async () => {
  const seen = recorder({ 'meta.check': { ok: true, dry: true, step: [{ field: 'status', from: 'ACTIVE', to: 'PAUSED' }], before: { status: 'ACTIVE' } },
    'meta.write': { ok: true, write: 'mw_1', summary: 'NL: Turn off ad set "Wedges | Broad"' } });
  const { o, moved } = opts();
  assert.equal(await W.metaSwitch(o, SET), true);
  assert.deepEqual(seen.map(x => x.name), ['meta.check', 'meta.write']);
  assert.equal(seen[0].body.dry, true);
  assert.deepEqual({ kind: seen[1].body.kind, level: seen[1].body.level, object: seen[1].body.object }, { kind: 'pause', level: 'adset', object: '9000000040' });
  assert.equal(seen[1].body.client_why, 'Turned off the ad set "Wedges | Broad".');
  assert.deepEqual(seen[1].body.expect, { status: 'ACTIVE' });
  assert.deepEqual(moved[0], { level: 'adset', id: '9000000040', status: 'PAUSED' });
});
await ok('a refusal writes nothing and the switch goes back', async () => {
  const seen = recorder({ 'meta.check': { error: 'Meta said no.' } });
  const { o, moved } = opts();
  assert.equal(await W.metaSwitch(o, SET), false);
  assert.deepEqual(seen.map(x => x.name), ['meta.check']);
  assert.deepEqual(moved, []);
});
await ok('a budget over 50% comes back big for the confirm, and nothing is written until commit', async () => {
  const seen = recorder({ 'meta.check': b => ({ ok: true, dry: true, step: [{ field: 'daily_budget', from: '10000', to: String(Math.round(b.amount * 100)) }], before: { daily_budget: '10000' } }),
    'meta.write': { ok: true, write: 'mw_2', summary: 'NL: budget' } });
  const { o } = opts();
  const r = await W.metaBudgetCheck(o, SET, 200);
  assert.equal(r.big, true);
  assert.ok(r.lines.some(l => /50% at a time/.test(l.text)));
  assert.deepEqual(seen.map(x => x.name), ['meta.check']);
  assert.equal(await r.commit(), true);
  const w = seen.find(x => x.name === 'meta.write').body;
  assert.equal(w.big, true);
  assert.equal(w.amount, 200);
  assert.deepEqual(w.expect, { daily_budget: '10000' });
  assert.equal(w.client_why, 'Raised the daily budget on the ad set "Wedges | Broad" from $100 to $200 a day.');
});
await ok('a small budget step needs no confirm; a row that does not hold its budget is refused before any write', async () => {
  const seen = recorder({ 'meta.check': { ok: true, dry: true, step: [{ field: 'daily_budget', from: '10000', to: '11000' }], before: { daily_budget: '10000' } } });
  const { o } = opts();
  const r = await W.metaBudgetCheck(o, SET, 110);
  assert.equal(r.big, false);
  assert.equal(r.lines.filter(l => l.tone === 'bad').length, 0);
  const cboSet = { ...SET, id: '9000000050' };
  const cbo = { id: '9000000051', level: 'campaign', name: 'BFCM', status: 'ACTIVE', budget: 1500, children: [cboSet] };
  const r2 = await W.metaBudgetCheck({ ...o, rows: [cbo] }, cboSet, 200);
  assert.ok(r2.error);
  assert.equal(seen.length, 1);
});

/* ---------- Google (the sample writer answers like google.js adsCampaignWrite) ---------- */
await ok('Google switch and budget in the sample world: dry run, write, the row moves, Undo writes it back', async () => {
  resetSample();
  const seen = [];
  setWriter(async (name, body) => { seen.push({ name, body: json(body) }); return sampleWrite(name, body); });
  const row = { id: '20240001', name: 'Brand Search', status: 'ENABLED', budget: 171, budgetShared: false };
  sampleGoogle([row, { id: '20240003', name: 'Shopping | Clubs', status: 'ENABLED', budget: 114, budgetShared: true }]);
  const moved = [];
  const o = { brand: nl(), onDone: e => moved.push(e), onUndo: e => moved.push({ undo: e }) };
  assert.equal(await W.googleSwitch(o, row, false), true);
  assert.deepEqual(seen.map(x => x.name), ['google.check', 'google.write']);
  assert.deepEqual(seen[1].body, { act: NL, kind: 'pause', object: '20240001', expect: { status: 'ENABLED' }, client_why: 'Turned off the Google campaign "Brand Search".' });
  assert.deepEqual(moved[0], { id: '20240001', status: 'PAUSED' });
  const r = await W.googleBudgetCheck(o, row, 400);
  assert.equal(r.big, true);
  assert.equal(await r.commit(), true);
  assert.deepEqual(seen.at(-1).body, { act: NL, kind: 'budget', object: '20240001', amount: 400, expect: { budget: 171 }, client_why: 'Raised the daily budget on the Google campaign "Brand Search" from $171 to $400 a day.' });
  const shared = await W.googleBudgetCheck(o, { id: '20240003', budget: 114 }, 120);
  assert.match(shared.error, /shared budget/);
  const cut = await W.googleBudgetCheck(o, row, 300);
  assert.ok(cut.lines.some(l => l.text === W.GOOGLE_TODAY_UNKNOWN), 'a cut says today is not read');
  assert.equal(W.GOOGLE_LOG_NOTE, undefined, 'the "not in the Change Log yet" note is gone');
  assert.ok(!cut.lines.some(l => /Change Log/.test(l.text)), 'the confirm no longer says it is not logged');
  assert.doesNotMatch(src('pages/ads/v7-write.js'), /not in the .*Change Log yet/);
  assert.match(src('pages/ads/v7-write.js'), /export const GOOGLE_TODAY_UNKNOWN = /, 'the today’s spend note stays');
  setWriter(null);
});
await ok('a Google write is logged (xw_ id, google_write row with client_why) and Undo goes through meta.undo', async () => {
  resetSample();
  const seen = [];
  setWriter(async (name, body) => { seen.push({ name, body: json(body) }); return sampleWrite(name, body); });
  const row = { id: '20240001', name: 'Brand Search', status: 'ENABLED', budget: 171.5, budgetShared: false };
  sampleGoogle([row]);
  const moved = [];
  const o = { brand: nl(), onDone: e => moved.push(e), onUndo: e => moved.push({ undo: e }) };
  const r = await W.googleBudgetCheck(o, row, 180);
  assert.equal(await r.commit(), true);
  const wrote = await sampleWrite('google.check', { act: NL, kind: 'budget', object: '20240001', amount: 190, dry: true });
  assert.match(wrote.summary, /\$180 → \$190/);
  const { sampleLog } = await import('../pages/ads/write-sample.js');
  const log = sampleLog()[0];
  assert.equal(log.event_type, 'google_write'); assert.equal(log.object_type, 'GOOGLE_CAMPAIGN');
  assert.equal(log.client_why, 'Raised the daily budget on the Google campaign "Brand Search" from $171.50 to $180 a day.');
  const AM = await import('../pages/ads/act-model.js');
  const id = AM.writeOf(log);
  assert.match(id, /^xw_s\d+$/, 'the Change Log reads the Google write id');
  assert.equal(AM.platformOfWrite(id), 'Google'); assert.equal(AM.undoneText([id]), 'Undone. Google has the old value back.');
  assert.equal(AM.writeOf({ event_type: 'slack_write', note: 'Write xw_abc.' }), null, 'other platforms are not undone from here');
  assert.equal(AM.writeOf({ event_type: 'locus_write', note: 'Write xw_abc.' }), null);
  /* review: Undo only on a Google campaign budget or on/off with a numeric id (the worker refuses the rest) */
  const g = (o) => AM.writeOf({ event_type: 'google_write', note: 'Write xw_abc.', object_type: 'GOOGLE_CAMPAIGN', object_id: '111', category: 'budget', ...o });
  assert.equal(g({}), 'xw_abc');
  assert.equal(g({ category: 'campaign_relaunched' }), 'xw_abc');
  assert.equal(g({ category: 'bid_strategy' }), null, 'a target change');
  assert.equal(g({ category: 'name' }), null, 'a rename');
  assert.equal(g({ object_type: 'GOOGLE_KEYWORD', category: 'campaign_paused' }), null, 'a keyword');
  assert.equal(g({ object_type: 'GOOGLE_NEGATIVE', category: 'targeting' }), null, 'a negative');
  assert.equal(g({ object_id: 'customers/1/campaigns/111', category: 'campaign_paused' }), null, 'a Strategist status on a resource name');
  assert.equal(AM.writeOf({ eventType: 'google_write', note: 'Write xw_abc.', objectType: 'GOOGLE_CAMPAIGN', objectId: '111', category: 'campaign_paused' }), 'xw_abc', 'the metrics row shape too');
  const u = await AM.undoMoves((n, b) => sampleWrite(n, b), NL, [id]);
  assert.ok(u.ok, JSON.stringify(u));
  assert.ok(AM.undoneSet(sampleLog()).has(id), 'an "Undo of xw_" row marks it undone');
  const C = await import('../pages/changes/model.js');
  const rows = C.teamRows(sampleLog().map(C.fromRaw));
  const mine = rows.find(x => x.write === id);
  assert.equal(mine.platform, 'google'); assert.equal(mine.app, true); assert.equal(mine.undone, true);
  assert.equal(C.fromUpdates([{ id: 1, platform: 'google', category: 'budget', why: 'x', level: 'campaign' }])[0].platform, 'google', 'the client sees Google changes with a line');
  setWriter(null);
});
await ok('Google budgets show cents in the cell and the confirm, whole dollars only when whole', async () => {
  assert.equal(M.budgetText(171.5), '$171.50');
  assert.equal(M.budgetText(171), '$171');
  assert.equal(M.budgetText(1250.25), '$1,250.25');
  const cell = T.budgetCell({ value: 171.5, cur: 'USD', whole: 'cents', name: 'Brand Search', check: async () => ({ big: true, lines: [], commit: async () => true }) });
  assert.equal(cell.querySelector('.v7-bud').textContent, '$171.50');
  await cell.querySelector('.v7-bud').fire('click');
  const inp = cell.querySelector('INPUT'); assert.equal(inp.value, '171.5');
  inp.value = '400';
  await inp.fire('keydown', { key: 'Enter' });
  await tick(); await tick();
  const cf = document.body.all(n => n.className.split(' ').includes('v7-cf')).pop();
  assert.match(cf.textContent, /\$171\.50 to \$400 a day/, 'cents in the confirm, whole for a whole amount');
  const [, set] = cf.all(n => n.tagName === 'BUTTON');
  assert.match(set.textContent, /^Set \$400 a day$/);
  const t = src('pages/ads/google-view.js');
  assert.match(t, /const budgetWhole = v7 \? 'cents' : wholeColumn/);
  assert.match(t, /v7 \? budgetText\(r\.budget, cur\) : columnText\(r\.budget/);
});
await ok('a campaign switched off always goes to the full sheet: nothing is written from the row', async () => {
  const seen = recorder({ 'meta.check': { ok: true, dry: true, step: [{ field: 'status', from: 'ACTIVE', to: 'PAUSED' }], before: { status: 'ACTIVE' } } });
  const { o, moved } = opts({ editOpts: { brand: nl(), rows: [] } });
  assert.equal(await W.metaSwitch(o, ABO), false);
  await tick();
  assert.deepEqual(seen, []);
  assert.deepEqual(moved, []);
});
await ok('v7 lead rows read "Lead ads" at every level; the hover cue is on the Meta tree only', () => {
  const t = src('pages/ads/meta-view.js'), c = src('pages/ads/v7-table.js');
  assert.match(t, /const leadRow = r => !!r\.lead \|\| !!\(v7 && v7\.isLead && v7\.isLead\(r\)\)/);
  assert.match(t, /cell: r => \(leadRow\(r\) \? h\('span', \{ class: 'c-dash' \}, 'Lead ads'\)/);
  assert.doesNotMatch(c, /\$\{R\} \.ads \.tbl tbody tr/, 'no pointer or underline on Google rows');
  assert.match(c, /\$\{R\} \.tbl\.cmp td\.num > \.v7-g \{ display: inline-flex; \}/);
  assert.match(c, /inset: -13px -8px/, '44px tall hit area');
});

/* ---------- v7 only; the old look is untouched ---------- */
await ok('the v7 cells draw no bars, ticks or sparklines', () => {
  const t = src('pages/ads/v7-table.js').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.doesNotMatch(t, /\b(hbar|miniBullet|cellBar|stackBar|sparkline|spark)\s*\(/);
  assert.doesNotMatch(t, /kit\/bar\.js/);
});
await ok('Meta rows in v7: no share bar, no goal bar, the switch and budget only through the v7 cells; v6 keeps its own', () => {
  const t = src('pages/ads/meta-view.js');
  assert.match(t, /const share = r => \(!v7 && /, 'the share bar is v6 only');
  assert.match(t, /v7 \? plainGoal\(numText\(r\.roasShown, 'ratio'\)[^:]*: h\('span', \{ class: 'c-gb' \}, gbar\(r\.roasShown/, 'ROAS: plain in v7, the goal bar in v6');
  assert.match(t, /v7 \? plainGoal\(money\(r\.cpaShown[^:]*: h\('span', \{ class: 'c-gb' \}, gbar\(r\.cpaShown/, 'CPA: plain in v7, the goal bar in v6');
  assert.match(t, /const editFor = !V7 && mayWriteBrand\(\) && !failed/, 'the pencil stays in v6');
  assert.match(t, /const ctl = controlsFor\(ctx\.session, brand, \{ failed \}\)/, 'controls follow the write rule');
  assert.match(t, /\.\.\.\(V7 \? \{ rowHeight: 'roomy', rowClass:/, 'v6 table spec unchanged');
});
await ok('Google rows in v7: plain spend and ROAS, the switch and budget for a writer only; v6 keeps its bars', () => {
  const t = src('pages/ads/google-view.js');
  assert.match(t, /v7 \|\| r\.level === 'remainder' \|\| r\.name === 'Total' \? columnText\(r\.spend[^:]*: cellBar/);
  assert.match(t, /v7 \? plainRoas\([^:]*: roasCell\(/);
  assert.match(t, /if \(!ctl \|\| r\.level === 'remainder'/);
  assert.match(t, /const v7 = V7 \? \{ ctl: controlsFor\(ctx\.session, brand\) \} : null/);
});
await ok('every v7 style sits under :root[data-look="v7"] or on a v7-only class', () => {
  const css = (/const CSS = `([\s\S]*?)`;/.exec(src('pages/ads/v7-table.js')) || [])[1] || '';
  const sels = css.replace(/\$\{R\}/g, 'ROOTV7').replace(/\/\*[\s\S]*?\*\//g, '').replace(/@media[^{]*\{/g, '').split('}').map(x => x.split('{')[0].trim()).filter(Boolean);
  for (const s of sels) for (const one of s.split(',')) assert.match(one.trim(), /^(ROOTV7|\.v7-)/, 'scoped: ' + one.trim());
});
await ok('no dashes in the new copy', () => {
  for (const f of ['pages/ads/v7-model.js', 'pages/ads/v7-table.js', 'pages/ads/v7-write.js', 'pages/ads/rowpanel.js']) assert.doesNotMatch(src(f), /\u2014|\u2013/, f);
});

done('v7tables.mjs');
