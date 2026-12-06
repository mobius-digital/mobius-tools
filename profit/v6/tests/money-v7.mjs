// node tests/money-v7.mjs (from profit/v6). Agency > Money in the new look (pages/money/money7.js): the margin guard (a
// client with no retainer, no team time or no tools reads "Needs ..." and is left out of the total, and the answer line
// says who), worst first, the diverging scale around $0, retainer flags in words, the loan never a payer to match, the
// owner guard before any read (a teammate, a client and See as client get the noaccess state and nothing is read), the
// handoff in index.js comes before the old page's styles, and the page keeps to the kit and the words rules.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { useFixtures, ok, done } from './_fixtures.mjs';

/* a tiny DOM, enough for h(), svgNode() and a stateBox (the email-v7 test's) */
class El {
  constructor(tag) { this.tagName = String(tag).toUpperCase(); this.attrs = {}; this.children = []; this.style = { setProperty: (k, v) => { this.style[k] = v; } }; this.dataset = {}; this.listeners = {}; this.parent = null;
    const cls = new Set(); this.classList = { add: c => cls.add(c), remove: c => cls.delete(c), toggle: c => (cls.has(c) ? cls.delete(c) : cls.add(c)), contains: c => cls.has(c) || (this.attrs.class || '').split(' ').includes(c) }; }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
  removeAttribute(k) { delete this.attrs[k]; }
  append(...k) { k.forEach(c => { if (c && c.nodeType === 1) c.parent = this; }); this.children.push(...k.filter(c => c != null)); }
  replaceChildren(...k) { this.children = []; this.append(...k); }
  addEventListener(t, f) { (this.listeners[t] = this.listeners[t] || []).push(f); }
  get nodeType() { return 1; }
  get firstChild() { return this.children[0] || null; }
  set innerHTML(v) { this._html = String(v); }
  get content() { const e = new El('svg'); return { firstChild: e }; }
  set textContent(v) { this.children = [{ nodeType: 3, text: String(v) }]; }
  get textContent() { return this.children.map(c => (c && c.nodeType === 1 ? c.textContent : c ? c.text || '' : '')).join(''); }
  get className() { return this.attrs.class || ''; }
  all(fn) { const out = []; const walk = n => n.children.forEach(c => { if (c && c.nodeType === 1) { if (fn(c)) out.push(c); walk(c); } }); walk(this); return out; }
  querySelector(sel) { return this.all(c => c.className.split(' ').includes(sel.slice(1)))[0] || null; }
}
globalThis.document = { createElement: t => new El(t), createElementNS: (ns, t) => new El(t), createTextNode: t => ({ nodeType: 3, text: String(t) }), getElementById: () => null, body: new El('body'), head: new El('head'), documentElement: new El('html'), addEventListener() {}, removeEventListener() {}, querySelector: () => null, activeElement: null };
globalThis.requestAnimationFrame = f => setTimeout(f, 0);
globalThis.addEventListener = () => {}; globalThis.removeEventListener = () => {};
globalThis.location = { search: '?v7=1', hash: '#/agency/all/money/index', pathname: '/', href: 'http://x/?v7=1' };

await useFixtures();
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = f => fs.readFileSync(path.join(ROOT, 'pages', 'money', f), 'utf8');
const noComments = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"\w])\/\/[^\n]*/g, '$1');
const { session, setSession } = await import('../session.js');
const { setReader, resetCache } = await import('../data.js');
const M = await import('../pages/money/money7.js');
const { sampleEconomics } = await import('../pages/money/sample.js');
const { billingRows } = await import('../pages/money/model.js');
const MONTH = '2026-12';
const econ = () => sampleEconomics(MONTH, MONTH);

await ok('the guard: a client with no retainer shows "Needs retainer" and is left out of the total', () => {
  const e = econ();
  const j = M.judgeRows(e);
  const fair = j.rows.find(r => r.id === 'brand_fairway_supply');
  assert.deepEqual(fair.needs, ['retainer'], 'Fairway Supply has nothing paid in the Ledger');
  assert.equal(fair.margin, null, 'no dollar margin for it');
  assert.equal(M.needsText(fair), 'Needs retainer');
  /* the total counts only clients with every input, plus the agency AI row */
  const counted = j.rows.filter(r => !r.needs.length);
  assert.ok(!counted.some(r => r.id === 'brand_fairway_supply'));
  const want = Math.round(counted.reduce((t, r) => t + r.margin, 0) * 100) / 100;
  assert.equal(j.total.margin, want);
  const raw = e.rows.find(r => r.brand === 'brand_fairway_supply');
  assert.ok(raw.margin < 0, 'the worker had a loss for it');
  assert.notEqual(j.total.margin, Math.round((e.totals.margin - e.ai_unassigned) * 100) / 100, 'its loss is not in the total');
  assert.equal(j.total.revenue, 7500, 'money in counted: Northlake and Harbor & Pine only');
  assert.match(M.answerLine(e), /Fairway Supply needs a retainer\)/);
});

await ok('the guard: no Asana project or no team cost is "Needs team time"; a row with no AI cost read is "Needs tools"', () => {
  const e = econ();
  const ck = M.judgeRows(e).rows.find(r => r.id === 'brand_copper_kettle_pets');
  assert.deepEqual(ck.needs, ['team time']);
  const noTools = econ(); noTools.rows = noTools.rows.map(r => (r.brand === 'brand_harbor_and_pine' ? { ...r, ai_cost: null } : r));
  assert.deepEqual(M.judgeRows(noTools).rows.find(r => r.id === 'brand_harbor_and_pine').needs, ['tools']);
  const unset = econ(); unset.people_set = false; unset.totals = { ...unset.totals, team_cost: 0 };
  const j = M.judgeRows(unset);
  assert.ok(j.rows.filter(r => !r.unassigned).every(r => r.needs.includes('team time')));
  assert.equal(j.total.margin, null, 'nothing to count: no total margin, never $0');
  assert.match(M.answerLine(unset), /No client margin can be worked out yet/);
});

await ok('the answer line: how many make money, the worst, who is left out, who is past due', () => {
  const e = econ();
  const bill = billingRows([{ id: 'brand_copper_kettle_pets', name: 'Copper Kettle Pets' }], { brand_copper_kettle_pets: { state: 'ok', data: { known: true, billing: { status: 'past_due', amount: 250000 } } } });
  const line = M.answerLine(e, bill);
  /* every client is counted: four clients on the chart, four in the sentence */
  assert.match(line, /^2 of 4 clients make money this month. 2 can’t be judged yet \(Copper Kettle Pets needs team time, Fairway Supply needs a retainer\)\./);
  assert.match(line, /Copper Kettle Pets is past due\./);
  const loss = econ(); loss.rows = loss.rows.map(r => (r.brand === 'brand_harbor_and_pine' ? { ...r, team_cost: 4240, margin: -1264.8 } : r));
  assert.match(M.answerLine(loss), /^1 of 4 clients make money this month. Harbor & Pine costs us \$1,265 more than it pays. 2 can’t be judged yet/);
  const down = econ(); down.ledger = { ok: false, error: 'timeout' };
  assert.match(M.answerLine(down), /^Could not read the Ledger/);
  assert.equal(M.leftLine([{ name: 'A', needs: ['retainer'] }, { name: 'B', needs: ['retainer'] }, { name: 'C', needs: ['team time'] }]), 'A needs a retainer, B needs a retainer, C needs team time');
});

await ok('worst first, a $0 line that moves with the data, retainer flags in words', () => {
  assert.deepEqual(M.worstFirst([{ name: 'a', margin: 5 }, { name: 'b', margin: -3 }, { name: 'c', margin: null }]).map(r => r.name), ['b', 'a', 'c']);
  assert.equal(M.leftLine([1, 2, 3, 4].map(i => ({ name: 'N' + i, needs: [i < 4 ? 'retainer' : 'team time'] }))), '3 need a retainer, 1 needs team time', 'past three names it counts');
  /* one scale for every bar: the biggest of money in and cost is the full track; a loss's cost runs past its money in */
  const sc = M.barScale([{ revenue: 4500, team_cost: 2150, ai_cost: 50 }, { revenue: 1000, team_cost: 1800, ai_cost: 200 }]);
  assert.equal(sc.span, 4500);
  assert.equal(sc.w(4500), 100);
  assert.ok(sc.w(2000) > sc.w(1000), 'the loss row draws cost past money in');
  assert.deepEqual(M.retainerFlags({ status: 'past_due', card: false, collection: 'Auto charge' }), ['Past due', 'No card']);
  assert.deepEqual(M.retainerFlags({ status: 'active', card: false, collection: 'Invoice' }), [], 'an invoiced client needs no card');
});

await ok('a teammate, a client and See as client: the noaccess state and nothing is read', async () => {
  const owner = session().me, seen = [];
  setReader(async p => { seen.push(p); throw new Error('read'); }); resetCache();
  for (const [role, asClient] of [['team', false], ['client', false], ['owner', true]]) {
    setSession({ me: { ...owner, role }, asClient });
    const el = new El('div'), heads = [];
    M.renderMoney7(el, { session: session(), setHead: x => heads.push(x) });
    assert.match(el.textContent, /Owner's page/);
    assert.ok(el.all(c => c.className.includes('l7-sbox noaccess')).length, role + ': the noaccess stateBox');
  }
  await new Promise(r => setTimeout(r, 30));
  assert.deepEqual(seen, []);
  setSession({ me: owner, asClient: false });
  M.cleanupMoney7();
});

await ok('the page: owner guard before any read, handoff before the old styles, kit parts, ember once, words', () => {
  const s = noComments(src('money7.js'));
  assert.ok(s.indexOf('canSeeMoney(ctx.session)') < s.indexOf('moneyRead('), 'the guard comes first');
  const idx = src('index.js');
  assert.ok(idx.indexOf("import('./money7.js')") < idx.indexOf("addStyles('mn-css', CSS)"), 'the new look never draws the old page');
  assert.match(idx, /if \(V7MOD\) V7MOD\.cleanupMoney7\(\)/);
  assert.match(s, /from '\.\.\/\.\.\/kit\/v7\.js'/);
  assert.ok(!/from '\.\.\/\.\.\/kit\/overlay\.js'|from '\.\.\/\.\.\/kit\/states\.js'/.test(s), 'no v6 parts');
  assert.equal((s.match(/l7-mn-hot/g) || []).length, 2, 'ember only on the Margin tile (both of its states)');
  assert.ok(!/innerHTML|insertAdjacentHTML|\bhtml:/.test(src('money7.js') + src('money7-css.js')));
  for (const f of ['money7.js', 'money7-css.js']) {
    const t = src(f);
    assert.ok(!new RegExp(String.fromCharCode(0x2013, 0x2014).replace(/./g, c => c + "|").slice(0, -1)).test(t), f + ': an em dash');
    assert.ok(!/'[^'\n]*![^'=\n]*'/.test(noComments(t).replace(/!==?|!\(|!\w|!\[/g, '')), f + ': an exclamation mark in a string');
    assert.ok(!/font-size:\s*(?:[0-9]|1[01])(?:\.\d+)?px/.test(t), f + ': text under 12px');
  }
  assert.match(src('money7-css.js'), /@media \(hover: hover\)/);
  assert.match(src('money7-css.js'), /prefers-reduced-motion: reduce/);
  assert.match(src('money7-css.js'), /box-shadow: var\(--focus\)/);
  /* a transfer is never a payer to match: the loan to Lucky stays out of the gap chips */
  /* no empty bar tracks: a client with no margin gets a line, the agency AI a footnote, the totals line plain words */
  assert.match(s, /l7-mn-need/);
  assert.match(s, /AI not tied to a client: /);
  assert.match(s, /Total matches the rows/);
  assert.ok(!/Rows add up|in the current/.test(s), 'say where the write lives');
  assert.match(s, /Tools > Agency economics/);
  assert.match(s, /Settings > The brand/);
  assert.match(src('money7-css.js'), /var\(--grad-bar\)/);
  assert.match(src('money7-css.js'), /max-width: 1099px/);
  assert.match(s, /const LOAN = \/\\bloan\\b\|transfer\/i/);
});

done('money-v7');
