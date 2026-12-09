// node tests/morning.mjs (from profit/v6). The Morning report (agency, owner only): the plain words it builds from the
// report (states, top lines, the hand off message, the route a hand off takes, due days), that the second
// company's channels are never summed, that every write goes through write.js names, and no dashes or innerHTML.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import * as M from '../pages/morning/model.js';
import * as A from '../pages/ads/act-model.js';
import { sampleReport, sampleWrite } from '../pages/morning/sample.js';

let n = 0; const ok = (name, fn) => { fn(); n++; console.log('PASS ', name); };
const brand = (cols, extra = {}) => ({ name: 'B', goal_mer: 2.5, break_even: 1.8, cols: [cols], ...extra });

ok('a brand card leads with the right state', () => {
  assert.equal(M.stateOf(brand({ spend: 500, sales: 0, mer: 0 })).word, 'No web sales');
  assert.equal(M.stateOf(brand({ spend: 500, sales: 600, mer: 1.2 })).word, 'Under break-even');
  assert.equal(M.stateOf(brand({ spend: 500, sales: 1100, mer: 2.2 })).word, 'Under goal');
  assert.equal(M.stateOf(brand({ spend: 500, sales: 1500, mer: 3 })).word, 'At goal');
  assert.equal(M.stateOf(brand({ spend: 500, sales: 1500, mer: 3 }, { goal_mer: null })).word, 'No goal set');
  assert.equal(M.stateOf(brand({})).word, 'No numbers yet');
});

ok('a brand with no numbers anywhere is left out; one number is enough to show it', () => {
  assert.equal(M.hasNumbers({ cols: [{ sales: null, spend: null }], days14: [{ sales: null, spend: null }] }), false);
  assert.equal(M.hasNumbers({ cols: [{ sales: null, spend: 0 }] }), true);
  assert.equal(M.hasNumbers({ cols: [], days14: [{ sales: 12, spend: null }] }), true);
});

ok('the Mobius top line counts only brands it can judge', () => {
  const l = M.mobiusLine([brand({ spend: 1, sales: 3, mer: 3 }, { name: 'A' }), brand({ spend: 1, sales: 0, mer: 0 }, { name: 'C' }), brand({}, { name: 'D' })]);
  assert.equal(l.lead, '1 of 2 brands at goal.');
  assert.equal(l.rest, 'C had no web sales.');
});

ok('the second company line is the website only, never a total across channels', () => {
  const r = sampleReport({});
  const text = M.luckyLine(r.lucky).parts.map(p => p.t || p.b).join('');
  assert.match(text, /^Website \$[\d,]+ at \d\.\d\dx store MER/);
  const all = (r.lucky.channels || []).reduce((s, c) => s + (c.cols && c.cols[0] && c.cols[0].sales || 0), 0);
  if (all) assert.ok(!text.includes(M.money(all)), 'no summed channel figure');
});

ok('the hand off message has the flag, facts, why, ask, due day and link, in that order', () => {
  const f = { company: 'mobius', type: 'under_break_even', brand: 'Summit Sticks', title: 'Under break-even 3 days', facts: 'Store MER 1.40x vs 1.80x break-even', why: 'Likely the site: conversion 1.1% vs 2.0% (30-day)', link: 'https://x.example.com/b' };
  const m = M.messageOf(f, { person: 'Sam Lee', due: '2026-12-11' });
  assert.deepEqual(m.split('\n'), [
    'Sam, Summit Sticks: Under break-even 3 days.',
    'Store MER 1.40x vs 1.80x break-even.',
    'Likely the site: conversion 1.1% vs 2.0% (30-day).',
    'Ask: ' + M.ASKS.under_break_even,
    'Due Friday, Dec 11.',
    'https://x.example.com/b',
  ]);
  assert.match(M.messageOf(f, { person: 'Sam', ask: 'Call me' }), /Ask: Call me\./, 'an edited ask wins and ends with a period');
});

ok('Cole\'s four default asks are word for word', () => {
  assert.equal(M.ASKS.over_budget, 'Find which campaign is over and bring spend back to budget, or tell me why it should stay.');
  assert.equal(M.ASKS.client_unanswered, 'Reply to the client today.');
  assert.equal(M.ASKS.no_web_sales, 'Check checkout and tracking.');
  assert.match(M.ASKS.under_break_even, /^Find why .*likely why.* and tell me the fix\.$/);
});

ok('due picks land on the right day', () => {
  assert.equal(M.dueDate('2026-12-10', 'Today'), '2026-12-10');     // a Thursday
  assert.equal(M.dueDate('2026-12-10', 'Tomorrow'), '2026-12-11');
  assert.equal(M.dueDate('2026-12-10', 'Friday'), '2026-12-11');
  assert.equal(M.dueDate('2026-12-11', 'Friday'), '2026-12-18', 'on a Friday, Friday means next week');
  assert.equal(M.dueDate('2026-12-10', 'Monday'), '2026-12-14');
});

ok('hand offs route: second company by its own Google account or a message, Mobius by Slack', () => {
  assert.equal(M.routeOf({ company: 'lucky' }, { name: 'Riley', lucky_email: 'riley@example.com' }).via, 'google');
  assert.equal(M.routeOf({ company: 'lucky' }, { name: 'Morgan' }).via, 'message');
  assert.equal(M.routeOf({ company: 'mobius' }, { name: 'Sam' }).via, 'slack');
  const ppl = [{ name: 'A', company: 'mobius' }, { name: 'B', company: 'lucky' }, { name: 'C', company: 'both' }];
  assert.deepEqual(M.peopleFor({ company: 'lucky' }, ppl).map(p => p.name), ['B', 'C']);
});

ok('every Mobius number flag has a likely why, every flag an ask', () => {
  const r = sampleReport({});
  for (const f of r.flags) {
    assert.ok(M.askOf(f).length > 10, f.id);
    if (f.company === 'mobius' && f.type !== 'client_unanswered') assert.ok(f.why && /^Likely /.test(f.why), 'why on ' + f.id);
  }
});

ok('sample writes keep state and undo clears it', async () => {
  await sampleWrite('morning.mine', { flag_id: 'x1' });
  const r = await sampleWrite('morning.undo', { flag_id: 'x1' });
  assert.equal(r.state, null);
});

ok('the parts that open: card link, words, and the one tap Yes client line', () => {
  assert.equal(M.cardHref('bonk_golf', 'ab12'), '#/brand/bonk_golf/creative/production?card=ab12');
  assert.equal(M.platformWord('google'), 'Google'); assert.equal(M.platformWord('meta'), 'Meta');
  assert.equal(M.statusWord('CAMPAIGN_PAUSED'), 'Off with its campaign'); assert.equal(M.statusWord('ACTIVE'), 'On');
  assert.equal(M.levelWord('adset'), 'Ad set');
});
ok('one tap Yes writes the client line from the reason of the call, plain and with no dashes', () => {
  const line = A.autoClientLine({ do: 'pause', level: 'adset', adset_id: '1', why: '$589 in 7 days, ROAS 1.1x ' + String.fromCharCode(8212) + ' goal 2x.' });
  assert.equal(line, 'We turned off an ad set that was spending without enough sales, so the money goes to the ads that sell. The numbers: $589 in 7 days, ROAS 1.1x, goal 2x.');
  assert.equal(A.autoClientLine({ do: 'budget', dir: 'up', adset_id: '1' }, 300, 200), 'We raised the budget on an ad set that is selling under the goal cost.');
  const act = readFileSync(new URL('../pages/ads/act.js', import.meta.url), 'utf8');
  assert.match(act, /export async function quickYes/);
});

ok('the page writes only through write.js names, no innerHTML, no dashes', () => {
  const dir = new URL('../pages/morning/', import.meta.url);
  const write = readFileSync(new URL('../write.js', import.meta.url), 'utf8');
  for (const f of readdirSync(dir)) {
    const src = readFileSync(new URL(f, dir), 'utf8');
    assert.ok(!/innerHTML/.test(src), f + ' uses innerHTML');
    assert.ok(!/fetch\(/.test(src), f + ' calls fetch directly');
    assert.ok(!new RegExp('[' + String.fromCharCode(8211, 8212) + ']').test(src), f + ' has an en or em dash');
    for (const m of src.matchAll(/write\('([a-z.]+)'/g)) assert.ok(write.includes(`'${m[1]}'`), m[1] + ' is not in write.js');
  }
});

ok('Send to clients: the note goes above the daily; sample sends keep state; channels save on the brand', () => {
  const src = readFileSync(new URL('../pages/morning/clients.js', import.meta.url), 'utf8');
  assert.match(src, /write\('brief\.post'/); assert.match(src, /write\('brief\.send'/); assert.match(src, /write\('rules\.save'/);
  const idx = readFileSync(new URL('../pages/morning/index.js', import.meta.url), 'utf8');
  assert.match(idx, /errs, clients, hero,/, 'Send to clients is the first section, above the top line, on phone and desktop');
  assert.match(idx, /openAdPanel\(/, 'a top ad opens the shared ad detail');
});

{
  const { sampleClients } = await import('../pages/morning/sample.js');
  const D = sampleClients();
  assert.ok(D.brands.length >= 4 && D.sender && D.sender.change);
  const draft = D.brands.find(b => b.status === 'draft');
  await sampleWrite('brief.post', { act: draft.act_id, date: draft.date, text: 'Big day.\n\n' + draft.text });
  await sampleWrite('brief.send', { act: draft.act_id, date: draft.date });
  const after = sampleClients().brands.find(b => b.act_id === draft.act_id);
  assert.equal(after.status, 'sent'); assert.ok(after.text.startsWith('Big day.\n\n')); assert.ok(after.sent_at && after.link);
  await sampleWrite('rules.save', { act: draft.act_id, rules: { daily_channels: ['whatnot'] } });
  assert.deepEqual(sampleClients().brands.find(b => b.act_id === draft.act_id).channels.saved, ['whatnot']);
  n++; console.log('PASS  sample Send to clients: a note posts with the daily, Send marks it sent, channels save');
}

console.log(`morning: ${n} passed, 0 failed`);
