// node tests/sale-day-v7.mjs (from profit/v6). Sale day in the new look (pages/sale-day/v7.js, v7-model.js, v7-style.js):
// one question with the answer under it; break-even, hold and goal on one ladder; the check-in's call with its moves
// and an Approve that only LINKS to the War Room check-in (the page writes nothing, never auto-scales); no call card
// for a client or on a past day; an expired or hands-off call has no Approve; the old look is unchanged.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { useFixtures, ok, done, NL, NOW } from './_fixtures.mjs';

/* a tiny DOM, enough for h(), svgNode() and the shared tooltip wiring (the adpop-v7 test's) */
class El {
  constructor(tag) { this.tagName = String(tag).toUpperCase(); this.attrs = {}; this.children = []; this.style = { setProperty: (k, v) => { this.style[k] = v; } }; this.dataset = {}; this.listeners = {}; this.parent = null;
    const cls = new Set(); this.classList = { add: c => { cls.add(c); this.attrs.class = ((this.attrs.class || '') + ' ' + c).trim(); }, remove: c => cls.delete(c), toggle: (c, on) => ((on === undefined ? !cls.has(c) : on) ? cls.add(c) : cls.delete(c)), contains: c => cls.has(c) || (this.attrs.class || '').split(' ').includes(c) }; }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
  hasAttribute(k) { return k in this.attrs; }
  removeAttribute(k) { delete this.attrs[k]; }
  append(...k) { k.forEach(c => { if (c && c.nodeType === 1) c.parent = this; }); this.children.push(...k.filter(c => c != null)); }
  prepend(...k) { this.children.unshift(...k); }
  replaceChildren(...k) { this.children = []; this.append(...k); }
  after(...k) { const p = this.parent; if (!p) return; const i = p.children.indexOf(this); k.forEach(c => { if (c && c.nodeType === 1) c.parent = p; }); p.children.splice(i + 1, 0, ...k); }
  remove() { if (this.parent) this.parent.children = this.parent.children.filter(c => c !== this); this.parent = null; }
  get isConnected() { return true; }
  addEventListener(t, f) { (this.listeners[t] = this.listeners[t] || []).push(f); }
  async fire(t, e = {}) { for (const f of (this.listeners[t] || []).slice()) await f({ stopPropagation() {}, preventDefault() {}, target: this, currentTarget: this, ...e }); }
  focus() {} matches() { return false; } getBoundingClientRect() { return { left: 0, top: 0, width: 680, height: 240 }; }
  get clientWidth() { return 680; }
  get nodeType() { return 1; }
  get firstChild() { return this.children[0] || null; }
  set innerHTML(v) { this._html = String(v); }
  get innerHTML() { return this._html || ''; }
  get content() { const e = new El('svg'); e._html = this._html; return { firstChild: e }; }
  set textContent(v) { this.children = [{ nodeType: 3, text: String(v) }]; }
  get textContent() { return this.children.map(c => (c && c.nodeType === 1 ? c.textContent : c ? c.text || '' : '')).join(''); }
  get className() { return this.attrs.class || ''; }
  set className(v) { this.attrs.class = v; }
  all(fn) { const out = []; const walk = n => n.children.forEach(c => { if (c && c.nodeType === 1) { if (fn(c)) out.push(c); walk(c); } }); walk(this); return out; }
  byClass(c) { return this.all(x => x.className.split(' ').includes(c)); }
  querySelector(sel) { return sel.startsWith('.') ? this.byClass(sel.slice(1))[0] || null : this.all(c => c.tagName === sel.toUpperCase())[0] || null; }
  querySelectorAll(sel) { return sel.startsWith('.') ? this.byClass(sel.slice(1)) : this.all(c => c.tagName === sel.toUpperCase()); }
  closest() { return null; }
}
globalThis.document = { createElement: t => new El(t), createElementNS: (ns, t) => new El(t), createTextNode: t => ({ nodeType: 3, text: String(t) }), getElementById: () => null, body: new El('body'), head: new El('head'), documentElement: new El('html'), addEventListener() {}, removeEventListener() {}, contains: () => true, activeElement: null };
globalThis.requestAnimationFrame = f => setTimeout(f, 0);
globalThis.innerWidth = 1440; globalThis.innerHeight = 900; globalThis.addEventListener = () => {}; globalThis.removeEventListener = () => {};

await useFixtures();
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR = path.join(ROOT, 'pages', 'sale-day');
const src = f => fs.readFileSync(path.join(DIR, f), 'utf8');
const strip = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const { session } = await import('../session.js');
const VM = await import('../pages/sale-day/v7-model.js');
const V = await import('../pages/sale-day/v7.js');
const SD = await import('../pages/sale-day/model.js');
const { sampleBundle } = await import('../pages/sale-day/sample.js');
const brand = { ...session().brands.find(b => b.id === NL), tz: 'America/Chicago' };
const look = () => { globalThis.location = { search: '?v7=1', hash: '#/', pathname: '/', href: 'http://x/?v7=1' }; };
const draw = (b, role = 'owner') => {
  const root = new El('div');
  V.saleDayV7(root, { brand, setHead() {}, session: { role, asClient: false } }, b, { open() {}, redraw() {} });
  return root;
};
const h2s = root => root.all(c => c.tagName === 'H2').map(c => c.textContent);
const links = root => root.all(c => c.tagName === 'A');
const live = (o = {}) => sampleBundle({ brand, team: true, now: NOW, ...o });

/* ---------- the pure parts ---------- */
await ok('answer: the MER against goal and break-even, the pace, and the check-in in one sentence', () => {
  const s = VM.answer({ mer: 3.62, goal: 2.6, be: 2.0, pace: { ahead: 1185, tick: 0.5 }, call: { asOf: '2026-11-28T14:41:00Z', label: 'Raises allowed' }, tz: 'America/Chicago' });
  assert.equal(s, 'Store MER is 3.62x today, over the 2.60x goal and the 2.00x break-even. Sales are $1,185 ahead of plan by now. The 8:41am check-in says raises allowed.');
  assert.match(VM.answer({ mer: 1.5, goal: 2.6, be: 2.0, tz: 'UTC' }), /under the 2\.00x break-even/);
  assert.match(VM.answer({ mer: 2.4, goal: 2.6, be: 2.0, hold: 2.3, tz: 'UTC' }), /over the 2\.00x break-even but under the 2\.60x goal, in the hold zone/);
  assert.match(VM.answer({ mer: 3, goal: 2.6, be: 2, call: { asOf: '2026-11-28T14:41:00Z', label: 'Hold', expired: true }, tz: 'America/Chicago' }), /out of date: wait for the next one/);
  assert.match(VM.answer({ mer: null, tz: 'UTC' }), /not read today yet/);
});
await ok('ladder: break-even, hold and goal on one scale; a hold line outside break-even..goal is dropped', () => {
  const sb = { rows: [], live: null, max: 3.2, goal: 2.6, breakEven: 2.0 };
  const L = VM.ladder({ sb, hold: 2.3 });
  assert.deepEqual(L.marks.map(m => m.id), ['be', 'hold', 'goal']);
  assert.equal(L.max, 4);
  assert.deepEqual(VM.ladder({ sb, hold: 2.9 }).marks.map(m => m.id), ['be', 'goal']);
  assert.deepEqual(VM.ladder({ sb: { ...sb, goal: null }, hold: null }).marks.map(m => m.id), ['be']);
});
await ok('hourPoints: one bar per hour through the last hour with data, running MER in the tooltip', () => {
  const p = VM.hourPoints({ sales: [100, 0, 250, null, null], spend: [40, 10, 60] }, [2.5, null, 2.9]);
  assert.equal(p.length, 3);
  assert.deepEqual(p.map(x => x.label), ['12am', '1am', '2am']);
  assert.match(p[2].tip.s, /running MER 2\.90x/);
  assert.deepEqual(VM.hourPoints(null), []);
});
await ok('moveList: raises first, then cuts, then holds; approveHref is the War Room check-in link', () => {
  const m = VM.moveList([{ objectName: 'h', kind: 'hold', action: null }, { objectName: 'c', kind: 'cut', action: {} }, { objectName: 'r', kind: 'raise', action: {} }, { kind: 'raise' }]);
  assert.deepEqual(m.map(x => x.objectName), ['r', 'c', 'h']);
  assert.equal(VM.approveHref('act_1', '2026-11-28T08'), '../?open=warlive&act=all&standing=2026-11-28T08&brand=act_1');
  assert.equal(VM.callTone({ kind: 'raise' }), 'good');
  assert.equal(VM.callTone({ kind: 'cut', expired: true }), null);
});

await ok('liveMoves: a move starts from the budget the change log ends on, at the same step', () => {
  const calls = [{ objectId: 'c1', objectName: 'BFCM 2026', kind: 'raise', label: 'Raise 25%', action: { kind: 'raise', summary: 'Raise 25%: $7,500/day to $9,375/day', before: 7500, after: 9375 } },
    { objectId: 'c2', objectName: 'Evergreen', kind: 'cut', label: 'Cut 20%', action: { summary: 'Cut 20%: $700/day to $560/day', before: 700, after: 560 } },
    { objectId: 'c3', objectName: 'Leads', kind: 'hold', action: null }];
  const rows = [ /* newest first */
    { at: '2026-11-28T19:36:00Z', objectId: 'c1', category: 'budget', summary: 'Budget: campaign "BFCM 2026" budget $7,500/day to $8,400/day (+12%)' },
    { at: '2026-11-28T13:12:00Z', objectId: 'c1', category: 'budget', summary: 'Budget: campaign "BFCM 2026" budget $6,000/day to $7,500/day (+25%)' },
    { at: '2026-11-28T15:00:00Z', objectName: 'Evergreen', category: 'budget', summary: 'Budget: campaign "Evergreen" budget $600/day to $700/day' },
    { at: '2026-11-28T16:00:00Z', objectId: 'c9', category: 'budget', summary: 'Budget: campaign "Other" budget $1/day to $2/day' }];
  const out = VM.liveMoves(calls, rows);
  assert.equal(out[0].action.summary, 'Raise 25%: $8,400/day to $10,500/day');
  assert.deepEqual([out[0].action.before, out[0].action.after], [8400, 10500]);
  assert.equal(out[0].rebased.from, 7500);
  assert.equal(out[1], calls[1], 'a log that ends on the check-in figure leaves the move alone');
  assert.equal(out[2], calls[2]);
  assert.equal(calls[0].action.before, 7500, 'the input is not changed');
  assert.deepEqual(VM.liveMoves(null, rows), []);
});
await ok('the sample log agrees with the moves in every state (default, hold, cut, worst)', () => {
  for (const q of ['', 'hold', 'cut', 'worst']) {
    globalThis.location = { search: '?v7=1', hash: '#/brand/x/sale-day/index' + (q ? '?data=' + q : '') + '&at=14:30', pathname: '/', href: 'http://x/?v7=1' };
    const b = live();
    const rows = b.changes.rows;
    for (const c of b.moves.calls) {
      const lb = VM.liveBudget(rows, c);
      if (c.action && lb) assert.equal(lb.to, c.action.before, `${q || 'default'}: ${c.objectName} starts from the logged budget`);
      if (c.action && lb) assert.ok(!(lb.from === c.action.before && lb.to === c.action.after), `${q || 'default'}: the log never shows the waiting move as done`);
      if (c.kind === 'cut' || c.kind === 'hold') assert.ok(!lb || lb.to <= lb.from, `${q || 'default'}: no logged raise on ${c.objectName}, which the check-in ${c.kind}s`);
    }
    if (q === 'cut' || q === 'hold') assert.ok(!rows.some(r => r.category === 'budget' && /Past buyers/.test(r.objectName || '')), q + ': no cap raise inside the campaign');
    const root = draw(b);
    const moves = root.byClass('sd7-moves')[0];
    assert.equal(root.byClass('sd7-rebased').length, 0, (q || 'default') + ': the sample needs no rebase');
    if (q === '') assert.match(moves.textContent, /Raise 25%: \$7,500\/day to \$9,375\/day/);
  }
  look();
});
await ok('cut state: spend ahead of the plan tick puts a warning on the spend tile and the pace bar', async () => {
  globalThis.location = { search: '?v7=1', hash: '#/brand/x/sale-day/index?data=cut&at=14:30', pathname: '/', href: 'http://x/?v7=1' };
  const root = draw(live());
  const t = root.byClass('sd7-hot')[0];
  assert.ok(t, 'the spend tile carries the warning');
  const chip = t.byClass('sd7-over')[0];
  assert.match(chip.textContent, /^\$[\d,]+ over plan$/, 'short words that fit the tile');
  assert.ok(chip.className.split(' ').includes('bad'));
  const { ic } = await import('../kit/v7-dom.js');
  assert.equal(chip.children[0].innerHTML, ic('arrow-up').innerHTML, 'an up arrow: spend is over, not under');
  assert.notEqual(ic('arrow-up').innerHTML, ic('arrow-down').innerHTML);
  const bars = root.byClass('sd7-pace')[0].byClass('sd7-fill');
  assert.ok(bars[1].className.split(' ').includes('bad'), 'the spend bar warns');
  look();
  assert.equal(draw(live()).byClass('sd7-hot').length, 0, 'no warning when the money is paying');
});
await ok('days table: "so far" on its own line; only days you can open look pressable, and the note says which', () => {
  look();
  const root = draw(live());
  const days = root.byClass('sd7-days')[0];
  const sf = days.byClass('sd7-sofar')[0];
  assert.ok(sf && sf.children.length === 2 && sf.children[1].textContent === 'so far', 'number and "so far" are two lines');
  const trs = days.all(x => x.tagName === 'TR' && x.parent && x.parent.tagName === 'TBODY');
  const today = trs.find(tr => / \(today\)$/.test(tr.textContent.split('$')[0]) || /\(today\)/.test(tr.children[0].textContent));
  /* (the test DOM's classList.remove does not reach className, so read the attributes the page also sets) */
  assert.ok(today && today.getAttribute('aria-disabled') === 'true' && !today.hasAttribute('tabindex'), 'the day on screen is not a pressable row');
  assert.ok(trs.some(tr => tr.getAttribute('tabindex') === '0' && !tr.hasAttribute('aria-disabled')), 'a past day is');
  assert.match(days.textContent, /Tap a past day to open it\./);
  assert.ok(!/Open a day to read it/.test(days.textContent));
});
await ok('top ads never add up past the Meta row (today and a past day)', () => {
  look();
  for (const b of [live(), sampleBundle({ brand, team: true, now: NOW, day: live().sale.start })]) {
    const meta = b.credit.rows.find(r => r.id === 'meta').revenue;
    const top = SD.topAds(b.ads.rows, 6).reduce((t, a) => t + a.revenue, 0);
    assert.ok(top <= meta, `top ads ${Math.round(top)} vs Meta ${Math.round(meta)}`);
    assert.ok(!/more than the/.test(draw(b).byClass('sd7-ads')[0].textContent), 'no mismatch note on the sample');
  }
  const b = live();
  b.ads.rows.forEach(a => { a.revenue *= 2; });
  assert.match(draw(b).byClass('sd7-ads')[0].textContent, /more than the \$[\d,]+ on the Meta row/, 'a live mismatch is said out loud');
});
await ok('a past day that spent past its budget: the spend bar warns', () => {
  look();
  const b = sampleBundle({ brand, team: true, now: NOW, day: live().sale.start });
  b.dayM.spend.value = b.war.plan[0].spend * 1.2;
  const bars = draw(b).byClass('sd7-pace')[0].byClass('sd7-fill');
  assert.ok(bars[1].className.split(' ').includes('bad'));
});
await ok('hours: 12pm is a fixed axis label, the table has a total row; top ads show 4 or 6', () => {
  look();
  const root = draw(live({ now: NOW }));
  const xl = root.byClass('sd7-hours')[0].byClass('l7-xl')[0];
  if (xl) assert.ok(xl.byClass('sd7-x').some(x => x.textContent === '12pm'), '12pm is labelled');
  const wall = root.byClass('l7-adwall')[0];
  const n = wall.children.length;
  assert.ok(n === 4 || n === 6 || n < 4, 'never 5 cards: ' + n);
  assert.ok(wall.className.includes('sd7-n' + n));
  assert.match(root.byClass('sd7-lad')[0].textContent, /Hold tick 2\.30x: from here to the 2\.60x, budgets stay put\./);
});

/* ---------- the page ---------- */
await ok('team, sale day live: the question, the tile row, the call beside the ladder, then hours, pace, days, channels, ads', () => {
  look();
  const b = live();
  assert.ok(b.call && b.moves, 'the sample has a check-in with moves');
  const root = draw(b);
  const t = h2s(root);
  assert.equal(t[0], V.ASK);
  for (const want of ['Raise, hold or cut?', 'Are we over break-even?', 'How today is building, hour by hour', 'Are we on pace for the day goal?', 'What changed today', 'Each sale day against its goal', "Where today's sales came from", 'Top ads today'])
    assert.ok(t.includes(want), 'missing ' + want + ' in ' + JSON.stringify(t));
  assert.ok(t.indexOf('Raise, hold or cut?') < t.indexOf('How today is building, hour by hour'), 'the call sits above the chart');
  assert.equal(root.byClass('l7-krow').length, 1, 'one tile row');
  assert.ok(root.byClass('sd7-say')[0].textContent.startsWith('Store MER is'), 'the answer line');
  const ap = links(root).filter(a => /sd7-approve/.test(a.className));
  assert.equal(ap.length, 1, 'one Approve');
  assert.match(ap[0].getAttribute('href'), /^\.\.\/\?open=warlive&act=all&standing=/);
  assert.match(ap[0].textContent, /Approve in the War Room/);
  assert.match(root.textContent, /Nothing changes until someone approves/);
  assert.match(root.textContent, /Raise 25%: \$7,500\/day to \$9,375\/day/);
  const mv = root.byClass('sd7-moves')[0];
  assert.equal(mv.byClass('l7-state').length, 0, 'moves are plain text rows, not pills');
  assert.equal(mv.all(c => c.tagName === 'BUTTON' || c.tagName === 'A').length, 0, 'nothing to press in the moves');
  assert.match(root.textContent, /Approval happens in the War Room check-in: one approval step/);
  const chip = root.byClass('sd7-vchip')[0];
  assert.ok(chip && /Check-in: Raises allowed/.test(chip.textContent), 'the verdict sits in the question block (shown on a phone)');
});
await ok('the tables keep what a phone row needs: Goal / Actual / Gap / MER, and Ad spend for a channel with no credited sales', () => {
  look();
  const root = draw(live());
  const keeps = cls => root.byClass(cls)[0].all(c => c.tagName === 'TD' && c.className.split(' ').includes('keep')).map(c => c.getAttribute('data-label'));
  assert.deepEqual([...new Set(keeps('sd7-days'))], ['Goal', 'Actual', 'Gap', 'MER']);
  assert.deepEqual([...new Set(keeps('sd7-ch'))], ['Ad spend', 'Credited sales', 'ROAS']);
  assert.ok(root.byClass('sd7-days')[0].all(c => c.tagName === 'TH').some(c => / \(today\)$/.test(c.textContent)), 'today reads "(today)"');
});
await ok('&data=cut and &data=hold reach the other calls in the sample', () => {
  for (const [q, label, move] of [['cut', 'Cuts only', /Cut 20%: \$7,500\/day to \$6,000\/day/], ['hold', 'Hold', null]]) {
    globalThis.location = { search: '?v7=1', hash: '#/brand/x/sale-day/index?data=' + q, pathname: '/', href: 'http://x/?v7=1' };
    const b = live();
    assert.equal(b.call.label, label, q);
    const root = draw(b);
    assert.ok(root.byClass('sd7-vchip')[0].textContent.includes(label), q);
    if (move) assert.match(root.textContent, move);
    else assert.ok(!/moves? wait/.test(root.textContent), 'no move waits on a hold');
  }
  look();
});
await ok('one since check-in number: one label, the cut and hold answer leads with it, no extra stats in the call card', () => {
  for (const [q, zone, want] of [['cut', 'bad', /^MER since the 8:41am check-in is 1\.6\dx, under the 2\.00x break-even\./], ['hold', null, /^MER since the 8:41am check-in is 2\.3\dx, over the 2\.00x break-even but under the 2\.60x goal\./]]) {
    globalThis.location = { search: '?v7=1', hash: '#/brand/x/sale-day/index?data=' + q + '&at=14:30', pathname: '/', href: 'http://x/?v7=1' };
    const root = draw(live());
    assert.match(root.byClass('sd7-say')[0].textContent, want, q);
    const lv = root.byClass('sd7-live')[0];
    assert.match(lv.textContent, /Since the 8:41am check-in/, q + ': the row label');
    const fill = lv.byClass('sd7-fill')[0];
    assert.equal(fill.className.split(' ').includes('bad'), zone === 'bad', q + ': the bar is red only under break-even');
    assert.equal(fill.className.split(' ').includes('good'), false, q);
    assert.equal(root.byClass('sd7-call')[0].byClass('l7-sgrid').length, 0, q + ': no stat grid in the call card');
    assert.match(root.textContent, /Since the 8:41am check-in: \d+ orders, \$[\d,]+ spend/, q + ': the source line');
    assert.ok(!/Since the \d+(am|pm) hour/.test(root.textContent), q + ': one name for the window');
  }
  look();
});
await ok('a closed day: its own question, no brand clock; plain channel names; no "split not read yet" note', () => {
  look();
  const b0 = live();
  const b = sampleBundle({ brand, team: true, now: NOW, day: b0.sale.start });
  const root = draw(b);
  assert.equal(h2s(root)[0], 'Did the day hit its goal?');
  assert.ok(!/brand time/.test(root.byClass('sd7-strip')[0].textContent), 'no clock on a closed day');
  const on = root.byClass('sd7-pip').filter(p => p.className.split(' ').includes('on'));
  assert.equal(on.length, 1, 'the shown day is the one filled pip');
  assert.ok(!/Custom ad spend/.test(root.textContent));
  assert.ok(!/split not read yet/.test(root.byClass('sd7-ch')[0].textContent));
  assert.ok(root.byClass('sd7-days')[0].byClass('sd7-short').some(x => /^[+\u2212]\$/.test(x.textContent)), 'a short gap with a real minus for the phone row');
});
await ok('a client sees the numbers but no call, no moves and no Approve', () => {
  look();
  const root = draw(live({ team: false }), 'client');
  const t = h2s(root);
  assert.ok(!t.includes('Raise, hold or cut?'));
  assert.ok(t.includes('Are we over break-even?'));
  assert.equal(root.byClass('sd7-vchip').length, 0, 'no verdict chip for a client');
  assert.equal(links(root).filter(a => /sd7-approve/.test(a.className)).length, 0);
  assert.ok(!/check-in says/.test(root.byClass('sd7-say')[0].textContent));
});
await ok('an expired or hands-off check-in loses its Approve', () => {
  look();
  for (const k of ['expired', 'handsOff']) {
    const b = live();
    b.call = { ...b.call, [k]: true };
    const root = draw(b);
    assert.ok(h2s(root).includes('Raise, hold or cut?'), k);
    assert.equal(links(root).filter(a => /sd7-approve/.test(a.className)).length, 0, k + ': no Approve');
  }
});
await ok('a past day of the sale: no call card, titles name that day', () => {
  look();
  const b0 = live();
  const root = draw(sampleBundle({ brand, team: true, now: NOW, day: b0.sale.start }));
  const t = h2s(root);
  assert.ok(!t.includes('Raise, hold or cut?'));
  assert.ok(t.some(x => /^Where sales came from on /.test(x)), JSON.stringify(t));
});
await ok('after the sale: the question becomes "Did the sale pay off?" and the days come first', () => {
  look();
  const root = draw(sampleBundle({ brand, team: true, now: NOW, variant: 'after' }));
  const t = h2s(root);
  assert.equal(t[0], V.ASK_AFTER);
  assert.equal(t[1], 'The sale, day by day');
});
await ok('no sale planned: an empty state, never a blank page', () => {
  look();
  const root = draw({ none: true });
  assert.match(root.textContent, /No sale in the plan/);
});

/* ---------- the rules ---------- */
await ok('wiring: the new look only behind isV7(), before the old draw; the check-in moves are read for the new look only', () => {
  const idx = src('index.js');
  assert.match(idx, /if \(isV7\(\)\) \{ saleDayV7\(root, ctx, b, /);
  assert.match(idx, /moves: isV7\(\)/);
});
await ok('the page writes nothing: no write.js, no fetch, no POST; Approve is a link', () => {
  for (const f of ['v7.js', 'v7-model.js', 'v7-style.js']) {
    const c = strip(src(f));
    /* built from parts so tests/readonly.mjs does not read a method key in this file */
    assert.ok(!new RegExp(['write\\.js', 'fetch\\(', 'meth' + 'od:\\s*\'POST\'', '\\bpost\\('].join('|')).test(c), f);
  }
});
await ok('styles: every rule scoped under .l7.sd7, tokens only, no em dashes, ember only as the accent', async () => {
  const css = (await import('../pages/sale-day/v7-style.js')).SD7_CSS.replace(/\/\*[\s\S]*?\*\//g, '');
  const sels = css.replace(/@(media|container)[^{]*\{/g, '').split('}').map(b => b.split('{')[0].trim()).filter(Boolean);
  assert.ok(sels.every(s => s.split(',').every(x => /^\.l7\.sd7\b/.test(x.trim()))), 'unscoped: ' + sels.filter(s => !s.split(',').every(x => /^\.l7\.sd7\b/.test(x.trim()))).slice(0, 3).join(' | '));
  assert.ok(!/#[0-9a-f]{3,8}\b/i.test(css), 'no raw hex colors');
  for (const f of ['v7.js', 'v7-model.js', 'v7-style.js', 'reads.js', 'sample.js', 'index.js']) assert.ok(!/\u2014/.test(src(f)), 'em dash in ' + f);
});

done('sale-day-v7');
