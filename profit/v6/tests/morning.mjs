// node tests/morning.mjs (from profit/v6). The Morning report (agency, owner only): the plain words it builds from the
// report (states, top lines, the hand off message, the route a hand off takes, due days), that the second
// company's channels are never summed, that every write goes through write.js names, and no dashes or innerHTML.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import * as M from '../pages/morning/model.js';
import * as A from '../pages/ads/act-model.js';
import { sampleReport, sampleWrite, sampleClients } from '../pages/morning/sample.js';
import { changeOverview, overviewLines, budgetMove } from '../pages/ads/changes-sum.js';
import * as C from '../pages/morning/clients.js';
import { APP_SENDER_ID } from '../config.js';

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

ok('the daily lives on the brand cards: no Send to clients section, the card strip, the sheet block, Send all waiting', () => {
  const src = readFileSync(new URL('../pages/morning/clients.js', import.meta.url), 'utf8');
  assert.match(src, /write\('brief\.note'/); assert.match(src, /write\('brief\.post'/); assert.match(src, /write\('brief\.send'/); assert.match(src, /write\('rules\.save'/);
  assert.match(src, /addEventListener\('click', stop\)/, 'the strip never opens the brand sheet');
  const idx = readFileSync(new URL('../pages/morning/index.js', import.meta.url), 'utf8');
  assert.ok(!/clientsSection/.test(idx), 'no separate Send to clients section');
  assert.match(idx, /google, errs, hero,/);
  assert.match(idx, /dailyStrip\(b\.act_id, b\.name\)/); assert.match(idx, /dailyBlock\(b\.act_id, b\.name\)/);
  assert.match(idx, /sendAllButton\(\)/); assert.match(idx, /clientOnlyCards\(/);
  assert.ok(!/h\('button'[^\n]*class: 'mr-card'[^\n]*dailyStrip/.test(idx), 'never a button inside a button');
  assert.match(idx, /chartHover\(wrap, svg/, 'the card line has the shared hover box');
  assert.match(idx, /chartHover\(chart, svg/, 'the sheet chart has the shared hover box');
  assert.match(idx, /openAdPanel\(/, 'a top ad opens the shared ad detail');
});

ok('the bar chart scale has headroom above the tallest bar and the goal, round ticks, zero days fine', () => {
  const a = M.niceScale([3.1, 7.64, 0, null, 2.2], 2.5, 'x');
  assert.ok(a.top > 7.64 * 1.05, 'room above 7.64x: ' + a.top);
  assert.equal(a.ticks[0], 0); assert.equal(a.ticks[a.ticks.length - 1], a.top);
  assert.ok(a.ticks.length <= 6);
  const z = M.niceScale([0, 0, 0], 2.5, 'x');
  assert.ok(z.top >= 2.5 * 1.05, 'all zero days still show the goal line inside: ' + z.top);
  const s = M.niceScale([0, 12400, 8800], null, '$');
  assert.ok(s.top >= 12400 * 1.05 && s.ticks.every(t => t % 1000 === 0 || t % 500 === 0));
  assert.equal(M.niceScale([], null, 'x').top, 0.5);
});

ok('Account changes overview: raises and cuts with the net and the biggest by name, on and off, new, copy, noise out', () => {
  const rows = [
    { category: 'budget', summary: 'Budget: ad set "Putters | Broad" budget $200/day → $260/day (+30%)' },
    { category: 'budget', summary: 'Budget: $1,200.00/day → $1,500.00/day', objectName: 'BFCM 2026' },
    { category: 'budget', summary: 'Budget: campaign "Holiday" budget $400/day to $300/day (-25%)' },
    { category: 'other', summary: 'Undone: Budget: ad set "Putters | Broad" budget $200/day to $260/day (+30%)' },
    { category: 'ad_paused', summary: 'Turn off ad "Wedge | Video": ACTIVE to PAUSED', objectType: 'AD' },
    { category: 'other', summary: 'Ad set "Warm" ACTIVE → PAUSED', objectType: 'ADSET' },
    { category: 'ad_relaunched', summary: 'Relaunched ad', objectType: 'AD' },
    { category: 'new_creative', summary: 'New ad', count: 6 },
    { category: 'creative', summary: 'New words on ad "Hat bundle"' },
    { category: 'other', summary: 'Image edited in library' },
    { category: 'other', summary: 'Ad delivered' },
    { category: 'campaign_relaunched', summary: 'Relaunched campaign "BFCM 2026"' },
    { category: 'targeting', summary: 'Audience changed' },
  ];
  const o = changeOverview(rows);
  assert.equal(o.noise, 4, 'image edits, delivery, the Relaunched echoes');
  assert.equal(o.raises.n, 2); assert.equal(o.cuts.n, 2);
  assert.equal(o.raises.top.name, 'BFCM 2026'); assert.equal(o.cuts.top.name, 'Holiday');
  assert.equal(o.net, 60 + 300 - 100 - 60);
  assert.deepEqual(o.off, { ad: 1, set: 1, campaign: 0 });
  assert.equal(o.newAds, 6); assert.equal(o.copy, 1); assert.equal(o.other, 1);
  const L = overviewLines(o);
  assert.equal(L[0].text, '2 raises and 2 cuts, +$200 a day overall. Biggest raise BFCM 2026, $1,200 to $1,500. Biggest cut Holiday, $400 to $300.');
  assert.equal(L[1].text, 'Turned off 1 ad and 1 ad set.');
  assert.equal(L[2].text, '6 new ads and 1 copy edit.');
  assert.deepEqual(budgetMove('$1,200/day to $1,500/day'), { from: 1200, to: 1500 });
  assert.equal(budgetMove('Name changed'), null);
  const D = String.fromCharCode(8211, 8212);
  for (const l of L) assert.ok(!new RegExp('[' + D + ']').test(l.text));
});

ok('the daily preview pieces: mrkdwn bold and italic, the old text form as a Slack message, the worst bar names the tone, state words', () => {
  const t = "*Bonk Golf · Monday, Dec 7*\n*YESTERDAY*\nSales $8,503\n_Triple Whale · more in the thread_";
  assert.deepEqual(C.dailyLines(t).map(l => l.kind), ['title', 'label', 'line', 'ctx']);
  const m = C.textMessage(t, 'bad');
  assert.equal(m.blocks[0].type, 'header'); assert.equal(m.blocks[0].text.text, 'Bonk Golf · Monday, Dec 7');
  assert.equal(m.attachments[0].color, C.BAR.bad); assert.equal(C.messageTone(m), 'bad');
  assert.equal(C.messageTone({ attachments: [{ color: C.BAR.good }, { color: C.BAR.warn }, { color: '#9a9a9a' }] }), 'warn', 'the worst bar wins; gray is not a tone');
  assert.equal(C.messageTone({ blocks: [] }), null);
  assert.deepEqual(C.BAR, { good: '#2EB67D', warn: '#ECB22E', bad: '#E01E5A' });
  assert.ok(!('withDoing' in C), 'the note is never written into the daily any more');
  assert.equal(C.stateWords(null).word, 'No daily today');
  assert.equal(C.stateWords({ status: 'draft' }).word, 'Waiting for you');
  assert.match(C.stateWords({ status: 'sent', sent_at: '2026-12-09T13:12:00Z' }).word, /^Sent 7:12\sAM$/);
  assert.equal(C.reportWords(null), null);
  assert.equal(C.reportWords({ period: 'weekly', read_status: 'points' }).word, 'Weekly: talking points ready');
  assert.equal(C.reportWords({ period: 'monthly', read_status: 'drafted' }).word, 'Monthly: summary waiting for you');
  assert.equal(C.reportWords({ period: 'weekly', status: 'sent' }).tone, 'good');
  const sk = sampleClients().brands.find(b => b.status === 'skipped');
  assert.ok(sk.report && sk.can_write_daily, 'a skipped Monday brand carries its weekly and can still write a daily');
  const src = readFileSync(new URL('../pages/morning/clients.js', import.meta.url), 'utf8');
  assert.match(src, /'brief\.draft'/); assert.match(src, /'read\.approve'/);
  assert.ok(!/WHAT WE.RE DOING/.test(src.replace(/\/\*[\s\S]*?\*\//g, '')), 'no WHAT WE\'RE DOING in the page');
  assert.match(src, /'1 reply'/); assert.match(src, /'APP'/); assert.match(src, /TILE_MARK/);
});

ok('the app mark carries its dark dot (the rail logo, the phone top and the Slack preview avatar draw one string)', () => {
  const icons = readFileSync(new URL('../icons.js', import.meta.url), 'utf8');
  assert.match(icons, /export const TILE_MARK = '<svg viewBox="0 0 24 24"[^']*<path d="M7\.8 4\.6v8\.6a4\.4 4\.4 0 0 0 4\.4 4\.4h5\.6"[^']*<circle cx="14\.4" cy="9\.3" r="2" fill="#1A0D04"\/>/);
  const shell = readFileSync(new URL('../shell.js', import.meta.url), 'utf8');
  assert.match(shell, /const LOGO = TILE_MARK;/);
});

{
  const { sampleClients } = await import('../pages/morning/sample.js');
  const D = sampleClients();
  assert.ok(D.brands.length >= 5 && D.sender && D.sender.note_name && D.sender.who === APP_SENDER_ID);
  assert.ok(D.brands.some(b => b.act_id === 'brand_meadow_socks'), 'a daily with no brand card');
  const draft = D.brands.find(b => b.status === 'draft' && !b.edited && !b.note);
  const m = draft.message;
  assert.equal(m.blocks[0].type, 'header'); assert.equal(m.blocks[1].type, 'context'); assert.equal(m.blocks[2].type, 'divider');
  assert.match(m.blocks[1].elements[0].text, /^Sales = online store/);
  assert.ok(m.attachments.length >= 3 && m.attachments.every(a => /^#[0-9A-Fa-f]{6}$/.test(a.color)));
  const colors = new Set(D.brands.flatMap(b => ((b.message && b.message.attachments) || []).map(a => a.color)));
  for (const c of ['#2EB67D', '#ECB22E', '#E01E5A', '#9a9a9a']) assert.ok(colors.has(c), 'the sample world shows ' + c);
  const meadow = D.brands.find(b => b.act_id === 'brand_meadow_socks');
  assert.deepEqual(meadow.message.attachments.map(a => a.color), ['#E01E5A', '#ECB22E', '#ECB22E'], 'red yesterday, yellow week and month');
  assert.ok(m.attachments.some(a => a.blocks[0].text && a.blocks[0].text.text.startsWith('*Week to date*')));
  assert.ok(/\u2013/.test(JSON.stringify(m)) && !/\u2014/.test(JSON.stringify(m)), 'ranges use an en dash, never an em dash');
  assert.equal(draft.thread.blocks[0].text.text, 'Ad spend by channel');
  assert.equal(draft.thread.blocks.length, 2, 'one context line, no per platform subtitle');
  assert.deepEqual(draft.thread.attachments[0].blocks[1].fields.map(f => f.text.split('\n')[0]), ['Ad spend', 'Attributed sales', 'Attributed orders', 'Cost per order']);
  await sampleWrite('brief.note', { act: draft.act_id, date: draft.date, text: 'Big day.' });
  const noted = sampleClients().brands.find(b => b.act_id === draft.act_id);
  assert.equal(noted.note, 'Big day.');
  assert.ok(!JSON.stringify(noted.message).includes('Big day.') && !noted.text.includes('Big day.'), 'the note is never inside the daily');
  await sampleWrite('brief.send', { act: draft.act_id, date: draft.date });
  const after = sampleClients().brands.find(b => b.act_id === draft.act_id);
  assert.equal(after.status, 'sent'); assert.ok(after.sent_at && after.link); assert.equal(after.note_sent.text, 'Big day.');
  await sampleWrite('rules.save', { act: draft.act_id, rules: { daily_channels: ['whatnot'] } });
  assert.deepEqual(sampleClients().brands.find(b => b.act_id === draft.act_id).channels.saved, ['whatnot']);
  n++; console.log('PASS  sample dailies: Block Kit like the worker, red, yellow, green and gray bars, the thread, a note kept apart, Send marks it sent, channels save');
}
console.log(`morning: ${n} passed, 0 failed`);
