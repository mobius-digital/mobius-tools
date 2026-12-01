// node tests/reportpanel.mjs (from profit/v6). The Reports team panel (pages/reports/panel.js): every button is one
// named write with the right body; Approve and send refuses an empty read before any call; a sent report has no
// enabled control that changes it; a client or "See as client" gets no panel and no report-read request; the scope
// warn line on a report that counts every channel. No DOM, no network.
import assert from 'node:assert/strict';
import { ok, done } from './_fixtures.mjs';
import { setReader } from '../data.js';
import { WRITES } from '../write.js';
import { panelAllowed, loadPanel, panelModel, makeActions, previewUrl, sendWords, channelWords, CHANGED, EMPTY_READ, REGEN_WORDS, AI_NOTE } from '../pages/reports/panel.js';

const KEY = { act: 'brand_northlake_golf', period: 'weekly', start: '2026-11-23' };
const recorder = (answer = { ok: true }) => {
  const calls = [];
  const send = async (name, body) => { calls.push({ name, body }); return typeof answer === 'function' ? answer(name, body) : answer; };
  return { calls, send };
};
const yes = async () => true, no = async () => false;

await ok('each button calls exactly one named write with the right body', async () => {
  const cases = [
    ['draft', ['We held budget; the gift guide ads start Thursday.'], 'read.draft', { ...KEY, notes: 'We held budget; the gift guide ads start Thursday.' }],
    ['save', ['A good week.'], 'read.save', { ...KEY, text: 'A good week.' }],
    ['approve', ['A good week.'], 'read.approve', { ...KEY, text: 'A good week.' }],
    ['approveSend', ['  A good week.  '], 'read.approve', { ...KEY, text: 'A good week.', send: true }],
    ['skip', [], 'report.skip', KEY],
    ['regenerate', [], 'report.generate', KEY],
    ['link', [], 'report.link', { act: KEY.act }],
  ];
  for (const [fn, args, name, body] of cases) {
    const r = recorder();
    await makeActions({ ...KEY, send: r.send, confirm: yes })[fn](...args);
    assert.equal(r.calls.length, 1, fn + ' makes one write');
    assert.equal(r.calls[0].name, name, fn);
    assert.deepEqual(r.calls[0].body, body, fn + ' body');
    assert.ok(name in WRITES, name + ' is on the write list');
  }
});

await ok('Approve and send refuses an empty read before any call or confirm', async () => {
  for (const text of ['', '   ', null, undefined, '\n\n']) {
    const r = recorder(); let asked = 0;
    await assert.rejects(makeActions({ ...KEY, send: r.send, confirm: async () => { asked++; return true; } }).approveSend(text), e => e.message === EMPTY_READ);
    assert.equal(r.calls.length, 0); assert.equal(asked, 0);
  }
});

await ok('a person saying no sends nothing; the confirm names the client channel and the sender', async () => {
  for (const fn of ['approveSend', 'skip', 'regenerate']) {
    const r = recorder();
    const out = await makeActions({ ...KEY, send: r.send, confirm: no })[fn]('A good week.');
    assert.deepEqual(out, { cancelled: true }); assert.equal(r.calls.length, 0, fn);
  }
  let seen = null;
  await makeActions({ ...KEY, channel: 'northlake-golf', send: recorder().send, confirm: async o => { seen = o; return true; } }).approveSend('A good week.');
  assert.match(seen.text, /#northlake-golf/); assert.match(seen.text, /sender set for client reports/);
  assert.match(sendWords(null), /the client's Slack channel/);
  let regen = null;
  await makeActions({ ...KEY, send: recorder().send, confirm: async o => { regen = o; return true; } }).regenerate();
  assert.equal(regen.text, REGEN_WORDS);
});

await ok('send errors print the server\'s words (an approve that sent nothing answers ok: false)', async () => {
  const r = recorder({ ok: false, approved: true, error: 'no client channel set for this brand - pick one in Settings' });
  await assert.rejects(makeActions({ ...KEY, send: r.send, confirm: yes }).approveSend('A good week.'), e => /no client channel set/.test(e.message));
  const gate = recorder(async () => { throw new Error('Write and approve how we read it first'); });
  await assert.rejects(makeActions({ ...KEY, send: gate.send, confirm: yes }).approve('x'), e => e.message === 'Write and approve how we read it first');
});

await ok('a sent report renders no enabled control that changes it', () => {
  const m = panelModel({ row: { period: 'weekly', period_start: KEY.start, status: 'sent', sent_at: '2026-11-30T16:00:00Z' }, read: { status: 'approved', read_text: 'A good week.', approved_by: 'team@example.com' }, data: { totals: {}, store_scope: 'web' } });
  for (const k of ['draft', 'save', 'approve', 'approveSend', 'skip', 'regenerate']) assert.equal(m.controls[k], false, k);
  assert.ok(m.sent && m.sent.at); assert.equal(m.who, null, 'no approver name on a sent report line');
  assert.match(m.state.text, /^Sent /);
});

await ok('a draft enables the writes; Not sent cannot be sent; no row: only Make the report', () => {
  const draft = panelModel({ row: { status: 'draft', read_status: 'drafted' }, read: { status: 'drafted', draft: 'A good week.' }, data: { totals: {}, store_scope: 'web' } });
  assert.ok(draft.controls.approveSend && draft.controls.draft && draft.controls.regenerate);
  assert.equal(draft.state.text, 'Summary drafted, not approved'); assert.equal(draft.draft, 'A good week.');
  const skipped = panelModel({ row: { status: 'skipped' }, data: { totals: {} } });
  assert.equal(skipped.state.text, 'Not sent'); assert.equal(skipped.controls.approveSend, false); assert.equal(skipped.controls.skip, false);
  const none = panelModel({ row: null });
  assert.equal(none.state.text, 'Not made yet'); assert.equal(none.made, false);
  assert.ok(Object.values(none.controls).every(x => x === false));
  const appr = panelModel({ row: { status: 'draft' }, read: { status: 'approved', read_text: 'A good week.', approved_by: 'team@example.com' }, data: { totals: {} } });
  assert.equal(appr.state.text, 'Approved'); assert.equal(appr.who, 'Approved by team@example.com');
});

await ok('the scope line: Online store only, or a warn line when the report counts every channel', () => {
  const web = panelModel({ row: { status: 'draft' }, data: { totals: {}, store_scope: 'web' } });
  assert.equal(web.scope.label, 'Online store sales: Online store only'); assert.equal(web.scope.warn, null);
  const all = panelModel({ row: { status: 'draft' }, data: { totals: {}, store_scope: 'all' } });
  assert.equal(all.scope.warn, 'Store sales count every channel in this report');
  const old = panelModel({ row: { status: 'draft' }, data: { totals: {} } });
  assert.equal(old.scope.warn, 'Store sales count every channel in this report', 'a report made before the split counts every channel');
});

await ok('a client or See as client renders no panel and makes no report-read request', async () => {
  assert.equal(panelAllowed({ role: 'client' }), false);
  assert.equal(panelAllowed({ role: 'owner', asClient: true }), false);
  assert.equal(panelAllowed({ role: 'team', asClient: true }), false);
  assert.equal(panelAllowed({ role: 'owner' }), true); assert.equal(panelAllowed({ role: 'team' }), true);
  const seen = [];
  setReader(async (path, o) => { seen.push(o.worker + ' ' + path); return { status: 'drafted' }; });
  const brand = { id: KEY.act }, p = { kind: 'weekly', from: KEY.start, to: '2026-11-29' }, row = { status: 'draft' };
  const off = await loadPanel(brand, p, row, { allowed: panelAllowed({ role: 'owner', asClient: true }) });
  assert.equal(off.read, null); assert.equal(seen.length, 0, 'no request at all');
  await loadPanel(brand, p, null, { allowed: true });
  assert.equal(seen.length, 0, 'no report row: nothing to read');
  const on = await loadPanel(brand, p, row, { allowed: true });
  assert.deepEqual(seen, ['ah /api/report-read?act=brand_northlake_golf&period=weekly&start=2026-11-23']);
  assert.equal(on.read.status, 'drafted');
  setReader(null);
});

await ok('the preview link is the v6 page with the period; the AI line says a person approves', () => {
  assert.equal(previewUrl({ ok: true, page: 'https://example.com/profit/v6/report.html?t=0123456789abcdef0123', token: '0123456789abcdef0123' }, 'weekly', KEY.start),
    'report.html?t=0123456789abcdef0123&period=weekly&start=2026-11-23');
  assert.equal(previewUrl({ ok: true, url: 'https://example.com/profit/?reports=0123456789abcdef0123' }, 'monthly', '2026-11-01'), null, 'the old archive link has no t=');
  assert.equal(previewUrl({ ok: true, sample: true }, 'weekly', KEY.start), 'report.html?sample=1&period=weekly&start=2026-11-23');
  assert.match(AI_NOTE, /Drafted by AI/); assert.match(AI_NOTE, /then approve/);
});

await ok('review S1: Approve and send refuses, before any confirm or write, when the report was redrawn since the page loaded', async () => {
  const r = recorder(); let asked = 0;
  await assert.rejects(makeActions({ ...KEY, send: r.send, confirm: async () => { asked++; return true; }, same: async () => false }).approveSend('A good week.'), e => e.message === CHANGED);
  assert.equal(r.calls.length, 0); assert.equal(asked, 0);
  const r2 = recorder();
  await makeActions({ ...KEY, send: r2.send, confirm: yes, same: async () => true }).approveSend('A good week.');
  assert.equal(r2.calls.length, 1);
});

await ok('review S3 and N5: an unsent report\'s client link carries no period; a stored channel id is never printed as a name', () => {
  const ans = { ok: true, token: '0123456789abcdef0123' };
  assert.equal(previewUrl(ans, 'weekly', KEY.start, { withPeriod: false }), 'report.html?t=0123456789abcdef0123');
  assert.equal(previewUrl({ sample: true }, 'weekly', KEY.start, { withPeriod: false }), 'report.html?sample=1');
  assert.equal(channelWords('C06JSQY5G87'), "the client's Slack channel");
  assert.equal(channelWords('#northlake-golf'), '#northlake-golf');
  assert.equal(channelWords(null), "the client's Slack channel");
  assert.ok(!/C06JSQY5G87/.test(sendWords('C06JSQY5G87')));
});

done('reportpanel');
