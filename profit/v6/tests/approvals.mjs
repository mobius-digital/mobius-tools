// node tests/approvals.mjs (from profit/v6). Approvals: the waiting rule is the bell's, a count equals its rows,
// Send, Edit and Do not send send exactly v5's names and bodies through write.js, an unapproved report writes nothing
// and opens Reports, a held item asks twice, a brand with no client channel posts to its team, clearing the queue
// leaves the empty text, and a client never opens it while a viewer gets no buttons.
import assert from 'node:assert/strict';
import { ok, done, NL, CK, SS } from './_fixtures.mjs';
import { setWriter } from '../write.js';
import { approvalsModel, isWaiting, canOpen, canAct, sendItems, otherRows, readApproved, reportsHref, EMPTY_TEXT, canSkip } from '../pages/approvals/model.js';
import { makeSend, sender, sendPlan, slackParts } from '../pages/approvals/send.js';
import { sampleAnswers, sampleWrite, resetSample } from '../pages/approvals/sample.js';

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
await ok('a brand with no client channel sends to: team', async () => {
  const a = answers(), seen = rec();
  const b = item(a, i => i.kind === 'brief' && i.act_id === CK), r = item(a, i => i.kind === 'report' && i.act_id === CK);
  assert.ok(b.none && r.none);
  assert.equal(sendPlan(b).go, 'team');
  await sender(b, { brands: BRANDS }).press(); await sender(r, { brands: BRANDS }).press();
  assert.deepEqual(seen, [{ name: 'brief.send', body: { act: CK, date: b.day, to: 'team' } }, { name: 'report.send', body: { act: CK, period: 'weekly', start: r.day, to: 'team' } }]);
  setWriter(null);
});
await ok('Edit sends brief.post or report.summary; reset sends { text: \'\', reset: true }', async () => {
  const a = answers(), seen = rec();
  const b = item(a, i => i.kind === 'brief' && i.act_id === NL), r = item(a, i => i.kind === 'report' && i.act_id === NL && i.period === 'weekly');
  await makeSend(b).savePost('New words');
  await makeSend(b).resetPost();
  await makeSend(r).saveSummary('Our read');
  assert.deepEqual(seen, [
    { name: 'brief.post', body: { act: NL, date: b.day, text: 'New words' } },
    { name: 'brief.post', body: { act: NL, date: b.day, text: '', reset: true } },
    { name: 'report.summary', body: { act: NL, period: 'weekly', start: r.day, summary: 'Our read' } },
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
  for (const i of sendItems(a0)) {
    const p = sendPlan(i);
    if (p.go === 'reports') await makeSend(i).skip();
    else { const s = sender(i, { brands: BRANDS }); let r = await s.press(); if (r.ask) r = await s.press(); assert.ok(r.sent); }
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
  assert.match(rows.find(r => r.kind === 'held').btn.href, /^#\/agency\/all\/notifications\/index\?row=/);
  for (const r of rows.filter(x => x.group === 'creative')) assert.match(r.btn.href, /^(#\/brand\/|\.\.\/v5\/#\/brand\/)/);
  assert.equal(rows.find(r => r.kind === 'review').n, 2, 'a card waiting on the client is not counted');
});
await ok('a failed source is left out and named', () => {
  const m = approvalsModel({ briefs: { rows: [] }, reports: null }, { brands: BRANDS });
  assert.ok(m.failed.includes('reports') && m.failed.includes('ad suggestions'));
});
await ok('Slack text reads as plain parts, never HTML', () => {
  assert.deepEqual(slackParts('*Hi* <https://example.com|the report> <b>'), [{ t: 'b', s: 'Hi' }, { t: 'text', s: ' ' }, { t: 'u', s: 'the report' }, { t: 'text', s: ' ' }, { t: 'text', s: 'b' }]);
});

done('approvals');
/* v5's modules keep a timer open: end here once the results are printed */
process.exit(process.exitCode || 0);
