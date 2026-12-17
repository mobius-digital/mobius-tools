// node tests/approvals.mjs (from profit/v6). Approvals: the waiting rule is the bell's, a count equals its rows,
// Send, Edit and Do not send send exactly v5's names and bodies through write.js, an unapproved report writes nothing
// and opens Reports, a held item asks twice, a brand with no client channel posts to its team, clearing the queue
// leaves the empty text, and a client never opens it while a viewer gets no buttons.
import assert from 'node:assert/strict';
import { ok, done, NL, CK, SS } from './_fixtures.mjs';
import { setWriter } from '../write.js';
import { approvalsModel, isWaiting, canOpen, canAct, sendItems, otherRows, readApproved, reportsHref, EMPTY_TEXT, canSkip, waitingByBrand, entries, statusOf, subOf, laneOf, batchOf, ageFrom, OLD_AFTER } from '../pages/approvals/model.js';
import { makeSend, sender, sendPlan, slackParts, pressOnce, editOnce, skipOnce, askWhy } from '../pages/approvals/send.js';
import { sampleAnswers, sampleWrite, resetSample, sampleRead, sampleToday } from '../pages/approvals/sample.js';
import { makeActions } from '../pages/reports/panel.js';

/* v5's bell reads location and storage at import: plain stand-ins, so its pure waitingFrom runs in node */
const mem = () => { const m = new Map(); return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; };
for (const [k, v] of Object.entries({ location: { search: '', hash: '', pathname: '/', href: 'http://127.0.0.1/' }, localStorage: mem(), sessionStorage: mem() })) if (!(k in globalThis)) globalThis[k] = v;
const { waitingFrom } = await import('../../v5/bell.js');
const TODAY = '2026-12-01';
const BRANDS = [{ id: NL, slug: 'northlake-golf', name: 'Northlake Golf' }, { id: CK, slug: 'copper-kettle-pets', name: 'Copper Kettle Pets' }, { id: SS, slug: 'summit-sticks', name: 'Summit Sticks' }];
const rec = () => { const seen = []; setWriter(async (name, body) => { seen.push({ name, body }); return { ok: true }; }); return seen; };
const answers = () => { resetSample(); return sampleAnswers(TODAY); };
const item = (a, pred) => sendItems(a).find(pred);

await ok('the waiting rule is the bell\'s: draft or error, and the count equals the rows', () => {
  for (const s of ['draft', 'error']) assert.ok(isWaiting({ status: s }));
  for (const s of ['sent', 'skipped', 'handled', 'pending', undefined]) assert.ok(!isWaiting({ status: s }));
  const a = answers();
  const m = approvalsModel(a, { brands: BRANDS, today: TODAY });
  const bell = waitingFrom({ briefs: a.briefs, reports: a.reports }, BRANDS).items.find(i => i.kind === 'send');
  assert.equal(m.items.length, bell.n, 'same number of client updates as the bell');
  const shown = m.groups.flatMap(g => g.entries).filter(e => e.type === 'send').length;
  assert.equal(shown, m.items.length, 'every waiting message is a row');
  const s = m.summary;
  assert.equal(s.find(x => x.id === 'daily').value + s.find(x => x.id === 'reports').value, m.items.length);
  assert.equal(m.count, m.groups.reduce((t, g) => t + g.entries.length, 0));
});
await ok('one unit: a waiting row. The strip, the brand filter, the per brand count and the total agree', () => {
  const a = { ...answers(), calls: { rows: [{ act_id: NL, platform: 'meta', kind: 'cut' }, { act_id: NL, platform: 'meta', kind: 'cut' }, { act_id: SS, platform: 'meta', kind: 'cut' }] } };
  const m = approvalsModel(a, { brands: BRANDS, today: TODAY });
  assert.equal(m.total, m.count, 'unfiltered, every row is shown once');
  /* the chips count the things a row holds (audit 12-06: "Ad suggestions 7" was 28 suggestions); the totals stay rows */
  assert.equal(m.summary.reduce((t, c) => t + c.value, 0), m.items.length + m.rows.reduce((t, r) => t + (r.n || 1), 0), 'the chips count things');
  assert.equal(m.summary.find(c => c.id === 'suggestions').value, 3, 'three suggestions over two brand rows');
  const by = waitingByBrand(m);
  for (const b of BRANDS) {
    const fm = approvalsModel(a, { brands: BRANDS, today: TODAY, brand: b.slug });
    assert.equal(fm.count, by[b.id] || 0, b.name + ': the brand filter shows the per brand count');
  }
  /* the sample asks span two brands: one row, on the agency total only, under no brand */
  const asks = m.rows.find(r => r.kind === 'asks');
  assert.equal(asks.act_id, null);
  assert.equal(Object.values(by).reduce((t, n) => t + n, 0) + 1, m.total);
  assert.ok(!entries({ items: [], rows: [asks] }, { brand: 'summit-sticks', brands: BRANDS }).length);
  /* asks for one brand belong to that brand */
  const one = otherRows({ requests: { items: [{ act_id: SS, kind: 'request', status: 'open', created_at: TODAY }] } }, BRANDS).rows.find(r => r.kind === 'asks');
  assert.equal(one.act_id, SS);
});
await ok('grouped by brand, oldest first', () => {
  const m = approvalsModel(answers(), { brands: BRANDS, today: TODAY });
  for (const g of m.groups) for (let i = 1; i < g.entries.length; i++) assert.ok((g.entries[i - 1].since || '9') <= (g.entries[i].since || '9'), g.name);
  const firsts = m.groups.filter(g => g.id).map(g => g.oldest);
  assert.deepEqual(firsts, [...firsts].sort());
  assert.ok(m.groups.every(g => g.entries.every(e => !e.act_id || e.act_id === g.id || e.kind === 'asks')));
});
await ok('Send on a brief sends brief.send { act, date }; on an approved report report.send { act, period, start }', async () => {
  const a = answers(), seen = rec();
  const b = item(a, i => i.kind === 'brief' && i.act_id === NL);
  assert.deepEqual(await sender(b, { brands: BRANDS }).press().then(r => r.sent), true);
  const r = item(a, i => i.kind === 'report' && i.act_id === NL && i.period === 'weekly');
  assert.ok(readApproved(r.read));
  await sender(r, { brands: BRANDS }).press();
  assert.deepEqual(seen, [{ name: 'brief.send', body: { act: NL, date: b.day } }, { name: 'report.send', body: { act: NL, period: 'weekly', start: r.day } }]);
  setWriter(null);
});
await ok('an unapproved report sends nothing and answers the Reports address on that week', async () => {
  const a = answers(), seen = rec();
  const r = item(a, i => i.kind === 'report' && i.act_id === SS);
  assert.ok(!readApproved(r.read));
  const res = await sender(r, { brands: BRANDS }).press();
  assert.deepEqual(res, { open: '#/brand/summit-sticks/reports/weekly?start=' + r.day });
  assert.equal(res.open, reportsHref(r, BRANDS));
  assert.deepEqual(seen, []);
  setWriter(null);
});
await ok('a held item needs the second confirm before any write', async () => {
  const a = answers(), seen = rec();
  const h = item(a, i => i.kind === 'brief' && i.act_id === SS);
  assert.ok(h.hold);
  const s = sender(h, { brands: BRANDS });
  assert.deepEqual(await s.press(), { ask: true });
  assert.deepEqual(seen, []);
  await s.press();
  assert.deepEqual(seen, [{ name: 'brief.send', body: { act: SS, date: h.day } }]);
  setWriter(null);
});
await ok('a brand with no client channel sends to: team, and the draft stays waiting (v5 parity)', async () => {
  const a = answers(), seen = rec();
  const b = item(a, i => i.kind === 'brief' && i.act_id === CK), r = item(a, i => i.kind === 'report' && i.act_id === CK);
  assert.ok(b.none && r.none);
  assert.equal(sendPlan(b).go, 'team');
  await sender(b, { brands: BRANDS }).press(); await sender(r, { brands: BRANDS }).press();
  assert.deepEqual(seen, [{ name: 'brief.send', body: { act: CK, date: b.day, to: 'team' } }, { name: 'report.send', body: { act: CK, period: 'weekly', start: r.day, to: 'team' } }]);
  /* the sample writer, like the worker, changes no status on a team post: the row stays, saying how to clear it */
  resetSample(); setWriter(sampleWrite);
  const a1 = sampleAnswers(), b1 = sendItems(a1).find(i => i.kind === 'brief' && i.act_id === CK);
  await sender(b1, { brands: BRANDS }).press();
  const after = sendItems({ ...sampleAnswers(), posted: new Set([b1.key]) }).find(i => i.key === b1.key);
  assert.ok(after && after.posted, 'still waiting after the team post');
  assert.equal(statusOf(after).text + '. ' + subOf(after), 'Posted to the team channel. Use Do not send to clear it.');
  setWriter(null); resetSample();
});
await ok('the click handlers: two clicks give one write (team post, Send, Save, Do not send)', async () => {
  const seen = [];
  setWriter(async (name, body) => { seen.push(name); await new Promise(r => setTimeout(r, 20)); return { ok: true }; });
  const a = answers();
  const team = item(a, i => i.kind === 'brief' && i.act_id === CK), plain = item(a, i => i.kind === 'brief' && i.act_id === NL);
  for (const press of [pressOnce(sender(team, { brands: BRANDS })), pressOnce(sender(plain, { brands: BRANDS }))]) {
    const [x, y] = await Promise.all([press(), press()]);
    assert.ok(x.sent && y.busy);
  }
  const save = editOnce(plain);
  const [s1, s2] = await Promise.all([save({ text: 'Hi' }), save({ text: 'Hi' })]);
  assert.ok(s1.ok && s2.busy);
  let asked = 0;
  const skip = skipOnce(plain, { confirm: async () => { asked++; return true; } });
  await Promise.all([skip(), skip()]);
  assert.equal(asked, 1, 'one confirm');
  assert.deepEqual(seen, ['brief.send', 'brief.send', 'brief.post', 'brief.skip']);
  /* a held item: the first press asks, a second click while it runs is ignored, the next press sends once */
  seen.length = 0;
  const held = pressOnce(sender(item(a, i => i.kind === 'brief' && i.act_id === SS), { brands: BRANDS }));
  assert.deepEqual(await held(), { ask: true });
  const [h1, h2] = await Promise.all([held(), held()]);
  assert.ok(h1.sent && h2.busy);
  assert.deepEqual(seen, ['brief.send']);
  setWriter(null);
});
await ok('Edit sends brief.post; reset sends { text: \'\', reset: true }; report.summary is gone (WRITES-25)', async () => {
  const a = answers(), seen = rec();
  const b = item(a, i => i.kind === 'brief' && i.act_id === NL), r = item(a, i => i.kind === 'report' && i.act_id === NL && i.period === 'weekly');
  await makeSend(b).savePost('New words');
  await makeSend(b).resetPost();
  assert.equal(makeSend(r).saveSummary, undefined);
  assert.deepEqual(seen, [
    { name: 'brief.post', body: { act: NL, date: b.day, text: 'New words' } },
    { name: 'brief.post', body: { act: NL, date: b.day, text: '', reset: true } },
  ]);
  setWriter(null);
});
await ok('Do not send sends the skip names', async () => {
  const a = answers(), seen = rec();
  const b = item(a, i => i.kind === 'brief' && i.act_id === NL), r = item(a, i => i.kind === 'report' && i.act_id === SS);
  await makeSend(b).skip(); await makeSend(r).skip();
  assert.deepEqual(seen, [{ name: 'brief.skip', body: { act: NL, date: b.day } }, { name: 'report.skip', body: { act: SS, period: 'weekly', start: r.day } }]);
  assert.ok(canSkip(b) && canSkip(r, true) && !canSkip(r, false));
  setWriter(null);
});
await ok('an error in a 200 answer is a failure', async () => {
  setWriter(async () => ({ error: 'no draft report for that period' }));
  const r = item(answers(), i => i.kind === 'report' && i.act_id === NL && i.period === 'weekly');
  await assert.rejects(makeSend(r).send(), /no draft report/);
  setWriter(null);
});
await ok('clearing every item leaves an empty queue and the empty text', async () => {
  resetSample();
  setWriter(sampleWrite);
  const a0 = sampleAnswers();
  /* Send where the client can get it; Do not send for a report with no approved read and for a brand with no
     client channel (a team post leaves the draft waiting, so Do not send is how it clears) */
  for (const i of sendItems(a0)) {
    const p = sendPlan(i);
    if (p.go !== 'send') await makeSend(i).skip();
    else { const s = sender(i, { brands: BRANDS }); let r = await s.press(); if (r.ask) r = await s.press(); assert.ok(r.sent && !r.team); }
  }
  const m = approvalsModel(sampleAnswers(), { brands: BRANDS, kind: 'messages' });
  assert.equal(m.items.length, 0);
  assert.equal(m.groups.filter(g => g.entries.some(e => e.type === 'send')).length, 0);
  assert.equal(EMPTY_TEXT, 'Nothing waiting to send');
  setWriter(null);
  resetSample();
});
await ok('a client or See as client cannot open it; a viewer gets no buttons', () => {
  assert.equal(canOpen({ role: 'client' }), false);
  assert.equal(canOpen({ role: 'owner', asClient: true }), false);
  assert.equal(canOpen({ role: 'owner' }), true);
  assert.equal(canAct({ role: 'team', me: { access: 'viewer' } }), false);
  assert.equal(canAct({ role: 'team', me: { read_only: true } }), false);
  assert.equal(canAct({ role: 'owner', me: {} }), true);
  assert.equal(canAct({ role: 'client', me: {} }), false);
});
await ok('the other rows link by address, never an import', () => {
  const a = answers();
  const { rows, failed } = otherRows({ ...a, calls: { rows: [{ act_id: NL, platform: 'meta', kind: 'cut' }, { act_id: NL, platform: 'meta', kind: 'launch' }, { act_id: NL, platform: 'google', kind: 'cut' }, { act_id: NL, kind: 'cut', decided: true }] } }, BRANDS);
  assert.deepEqual(failed, []);
  const sg = rows.find(r => r.kind === 'suggestions');
  assert.equal(sg.n, 1);
  assert.equal(sg.btn.href, '#/brand/northlake-golf/ads/meta?sg=side&sgmode=rules');
  assert.equal(rows.find(r => r.kind === 'asks').btn.href, '#/agency/all/clients/index?tab=requests');
  assert.match(rows.find(r => r.kind === 'held').btn.href, /^(#\/agency\/all\/notifications\/index\?row=|\.\.\/v5\/#\/agency\/all\/notifications\/watching$)/);
  for (const r of rows.filter(x => x.group === 'creative')) assert.match(r.btn.href, /^(#\/brand\/|\.\.\/v5\/#\/brand\/)/);
  assert.equal(rows.find(r => r.kind === 'review' && r.act_id === NL).n, 1, 'a card waiting on the client is not counted');
  assert.equal(rows.filter(r => r.kind === 'review').length, 2, 'one review row per brand');
});
await ok('v7: a held client message is answered in place and leaves the queue', async () => {
  resetSample(); setWriter(sampleWrite); const T7 = sampleToday();
  const n = sampleAnswers(T7).notices.bell[0];
  assert.equal(n.kind, 'release');
  await sampleWrite('notices.done', { id: n.id, answer: 'send' });
  const { rows } = otherRows(sampleAnswers(T7), BRANDS);
  assert.ok(!rows.some(r => r.kind === 'held'), 'answered message is gone');
});
await ok('v7: Monday clears from Approvals alone: Send all sends only ready rows, a read is approved and sent in place', async () => {
  resetSample(); setWriter(sampleWrite); const T7 = sampleToday();
  let a = sampleAnswers(T7);
  const items = sendItems(a);
  const batch = batchOf(items);
  assert.ok(batch.length >= 2 && batch.every(i => !i.hold && !i.none && (i.kind !== 'report' || readApproved(i.read))), 'held, team only and unread reports stay out of the batch');
  for (const i of batch) { const r = await sender(i, { brands: BRANDS }).press(); assert.ok(r.sent, 'sent on one press'); }
  const rd = items.find(i => laneOf(i) === 'read');
  assert.ok(rd, 'a report waits on its read');
  const acts = makeActions({ act: rd.act_id, period: rd.period, start: rd.day, channel: 'summit-sticks', confirm: async () => true, same: async () => true });
  await acts.draft('');
  assert.equal(sampleRead(rd, T7).status, 'drafted');
  await acts.approveSend('Good week. Next: hold spend.');
  a = sampleAnswers(T7);
  const left = sendItems(a);
  assert.ok(!left.some(i => laneOf(i) === 'ready' || laneOf(i) === 'read'), 'only rows that need a check are left');
  setWriter(null);
});
await ok('a failed source is left out and named', () => {
  const m = approvalsModel({ briefs: { rows: [] }, reports: null }, { brands: BRANDS });
  assert.ok(m.failed.includes('reports') && m.failed.includes('ad suggestions'));
});
await ok('Slack text reads as plain parts, never HTML', () => {
  assert.deepEqual(slackParts('*Hi* <https://example.com|the report> <b>'), [{ t: 'b', s: 'Hi' }, { t: 'text', s: ' ' }, { t: 'u', s: 'the report' }, { t: 'text', s: ' ' }, { t: 'text', s: 'b' }]);
});

await ok('old news never rides in Send all: week-old dailies, long-past reports and brands with sends off (audit 12-06)', async () => {
  const briefs = { rows: [
    { act_id: NL, account_name: 'Northlake Golf', date: '2026-11-27', status: 'draft', text: 'team brief: :wave: *Sales* up &amp; away' },
    { act_id: NL, account_name: 'Northlake Golf', date: '2026-12-05', status: 'draft', text: 'Yesterday was fine' },
    { act_id: SS, account_name: 'Summit Sticks', date: '2026-12-05', status: 'draft', text: 'Fine' },
  ] };
  const reports = { rows: [
    { act_id: NL, account_name: 'Northlake Golf', period: 'weekly', period_start: '2026-09-28', period_end: '2026-10-04', status: 'draft', read_status: 'approved' },
    { act_id: NL, account_name: 'Northlake Golf', period: 'weekly', period_start: '2026-11-23', period_end: '2026-11-29', status: 'draft', read_status: 'approved' },
  ] };
  const brands = [{ id: NL, slug: 'nl', name: 'Northlake Golf' }, { id: SS, slug: 'ss', name: 'Summit Sticks', sendsOff: true }];
  const m = approvalsModel({ briefs, reports, calls: { rows: [] }, board: { cards: [] }, requests: { items: [] }, notices: { bell: [] } }, { brands, today: '2026-12-06' });
  const by = k => m.items.find(i => i.key === k);
  assert.equal(laneOf(by('brief|' + NL + '|2026-11-27')), 'old');
  assert.equal(by('brief|' + NL + '|2026-11-27').stale, 9);
  assert.equal(laneOf(by('brief|' + NL + '|2026-12-05')), 'ready');
  assert.equal(laneOf(by('brief|' + SS + '|2026-12-05')), 'old', 'a brand with sends off never sends from Send all');
  assert.equal(laneOf(by('report|' + NL + '|weekly|2026-09-28')), 'old');
  assert.equal(laneOf(by('report|' + NL + '|weekly|2026-11-23')), 'ready', 'last week is still fresh');
  assert.deepEqual(batchOf(m.items).map(i => i.key).sort(), ['brief|' + NL + '|2026-12-05', 'report|' + NL + '|weekly|2026-11-23']);
  /* one age per row: the chip says past its date, the age tag carries the number (from the same day) */
  assert.equal(statusOf(by('brief|' + NL + '|2026-11-27')).text, 'Past its date');
  assert.equal(ageFrom(by('brief|' + NL + '|2026-11-27')), '2026-11-27');
  assert.equal(ageFrom(by('report|' + NL + '|weekly|2026-09-28')), '2026-10-04');
  assert.equal(by('brief|' + NL + '|2026-11-27').preview, 'Sales up & away', 'Slack markup out of the preview');

  /* Send on an old one asks first, then sends with anyway: true; sends off never writes */
  const sent = [];
  const fake = async (name, body) => { sent.push({ name, body }); return { ok: true }; };
  const old = sender(by('brief|' + NL + '|2026-11-27'), { brands, send: fake });
  assert.deepEqual(await old.press(), { ask: true }); assert.equal(sent.length, 0);
  assert.match(askWhy(by('brief|' + NL + '|2026-11-27')), /9 days ago\. Tap Send anyway/);
  await old.press();
  assert.deepEqual(sent[0], { name: 'brief.send', body: { act: NL, date: '2026-11-27', anyway: true } });
  const fresh = sender(by('brief|' + NL + '|2026-12-05'), { brands, send: fake });
  await fresh.press();
  assert.deepEqual(sent[1].body, { act: NL, date: '2026-12-05' }, 'a fresh one never carries anyway');
  const off = sender(by('brief|' + SS + '|2026-12-05'), { brands, send: fake });
  assert.deepEqual(off.plan, { go: 'team', off: true }, 'sends off keeps the team post, never the client send');
  await off.press();
  assert.deepEqual(sent[2], { name: 'brief.send', body: { act: SS, date: '2026-12-05', to: 'team' } }, 'only ever to the team channel');
  const fs = await import('node:fs');
  for (const f of ['approvals7.js', 'index.js']) {
    const src = fs.readFileSync(new URL('../pages/approvals/' + f, import.meta.url), 'utf8');
    assert.match(src, /i\.none \|\| i\.sendsOff \? 'Team post'/, f + ': a sends-off row still shows Team post');
    assert.ok(!/hands off brand/.test(src), f + ': says sends off, not hands off');
  }
});

await ok('sends off is its own flag: none by default since 2026-12-17 (Synergy is ours), Ice & Gold (hands off for buying) still sends; same rule as the server', async () => {
  const { brandOf, SENDS_OFF_DEFAULT } = await import('../session.js');
  const fs = await import('node:fs');
  const src = fs.readFileSync(new URL('../../worker/src/sendgate.js', import.meta.url), 'utf8');
  const list = src.match(/SENDS_OFF_DEFAULT\s*=\s*Object\.freeze\(\[([^\]]*)\]\)/)[1].match(/'[^']+'/g) || [];
  assert.deepEqual([...SENDS_OFF_DEFAULT], list.map(x => x.slice(1, -1)));
  const lim = src.match(/OLD_AFTER\s*=\s*Object\.freeze\((\{[^}]*\})\)/)[1];
  assert.deepEqual(Function('return ' + lim)(), { ...OLD_AFTER });
  assert.equal(brandOf({ id: 'brand_ice_and_gold', name: 'Ice & Gold' }).sendsOff, false);
  assert.equal(brandOf({ id: 'brand_ice_and_gold', name: 'Ice & Gold' }).handsOff, true);
  assert.equal(brandOf({ id: 'brand_veterinary_formula', name: 'VF' }).sendsOff, false);
  assert.equal(brandOf({ id: 'brand_x', name: 'X', goals_json: '{"sends_off":true}' }).sendsOff, true);
  /* a hands off brand's report is not moved to Old */
  const m = approvalsModel({ briefs: { rows: [] }, reports: { rows: [{ act_id: CK, account_name: 'IG', period: 'weekly', period_start: '2026-11-23', period_end: '2026-11-29', status: 'draft', read_status: 'approved' }] }, calls: { rows: [] }, board: { cards: [] }, requests: { items: [] }, notices: { bell: [] } },
    { brands: [{ id: CK, slug: 'ck', name: 'IG', handsOff: true, sendsOff: false }], today: '2026-12-06' });
  assert.equal(laneOf(m.items[0]), 'ready');
});
done('approvals');
/* v5's modules keep a timer open: end here once the results are printed */
process.exit(process.exitCode || 0);
