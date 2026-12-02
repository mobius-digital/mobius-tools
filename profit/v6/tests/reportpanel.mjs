// node tests/reportpanel.mjs (from profit/v6). The Reports team panel (pages/reports/panel.js): every button is one
// named write with the right body; Approve and send refuses an empty read before any call; a sent report has no
// enabled control that changes it; a client or "See as client" gets no panel and no report-read request; the scope
// warn line on a report that counts every channel. No DOM, no network.
import assert from 'node:assert/strict';
import { ok, done } from './_fixtures.mjs';
import { setReader } from '../data.js';
import { WRITES } from '../write.js';
import { panelAllowed, loadPanel, panelModel, makeActions, previewUrl, sendWords, channelWords, CHANGED, EMPTY_READ, REGEN_WORDS, AI_NOTE, UNAPPROVE_WORDS, UNSKIP_WORDS, generateReport, TEAM_WORDS } from '../pages/reports/panel.js';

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

await ok('WRITES-3: Triple Whale days missing offers Make it anyway, which resends with force: true; no sends nothing more', async () => {
  const refuse = 'Triple Whale data is missing for 7 of the 30 days - refresh Triple Whale data and regenerate (or generate anyway)';
  const answer = async (name, body) => { if (!body.force) throw Object.assign(new Error(refuse), { status: 400 }); return { ok: true }; };
  let asked = null;
  const r = recorder(answer);
  const out = await makeActions({ ...KEY, send: r.send, confirm: async o => { asked = o; return true; } }).make();
  assert.deepEqual(out, { ok: true });
  assert.deepEqual(r.calls.map(c => c.body), [KEY, { ...KEY, force: true }]);
  assert.equal(asked.title, 'Make it with 7 days missing?'); assert.equal(asked.yes, 'Make it anyway'); assert.match(asked.text, /7 of the 30 days/);
  const r2 = recorder(answer);
  assert.deepEqual(await generateReport(r2.send, KEY, no), { cancelled: true }); assert.equal(r2.calls.length, 1);
  // a 200 { error } with the same words is the same ask; any other refusal throws its own words
  const r3 = recorder(async (n, b) => (b.force ? { ok: true } : { error: refuse }));
  assert.deepEqual(await generateReport(r3.send, KEY, yes), { ok: true }); assert.equal(r3.calls.length, 2);
  await assert.rejects(generateReport(async () => { throw new Error('unknown brand'); }, KEY, yes), e => e.message === 'unknown brand');
  // Regenerate goes through the same ask
  const r4 = recorder(answer);
  await makeActions({ ...KEY, send: r4.send, confirm: yes }).regenerate();
  assert.equal(r4.calls.at(-1).body.force, true);
});

await ok('WRITES-6: Regenerate says an approved read goes back to draft and a Do not send report un-skips; a draft or save of an approved read asks', async () => {
  let seen = null;
  const cap = async o => { seen = o; return true; };
  await makeActions({ ...KEY, send: recorder().send, confirm: cap, approved: true }).regenerate();
  assert.equal(seen.text, REGEN_WORDS + ' ' + UNAPPROVE_WORDS);
  await makeActions({ ...KEY, send: recorder().send, confirm: cap, skipped: true }).regenerate();
  assert.equal(seen.text, REGEN_WORDS + ' ' + UNSKIP_WORDS);
  for (const fn of ['draft', 'save']) {
    const r = recorder();
    assert.deepEqual(await makeActions({ ...KEY, send: r.send, confirm: no, approved: true })[fn]('x'), { cancelled: true });
    assert.equal(r.calls.length, 0, fn + ' sends nothing on no');
    seen = null; const r2 = recorder();
    await makeActions({ ...KEY, send: r2.send, confirm: cap })[fn]('x');
    assert.equal(seen, null, fn + ' asks nothing when not approved'); assert.equal(r2.calls.length, 1);
  }
  const m = panelModel({ row: { period: 'weekly', period_start: KEY.start, status: 'draft' }, read: { status: 'approved', read_text: 'A good week.' }, data: { totals: {}, store_scope: 'web' } });
  assert.equal(m.approved, true);
});

await ok('WRITES-7: a brand with no client channel approves the read and posts to the team (report.send to: team); no sends nothing', async () => {
  const r = recorder();
  let asked = null;
  await makeActions({ ...KEY, send: r.send, confirm: async o => { asked = o; return true; } }).approveTeam('  A good week.  ');
  assert.deepEqual(r.calls, [{ name: 'read.approve', body: { ...KEY, text: 'A good week.' } }, { name: 'report.send', body: { ...KEY, to: 'team' } }]);
  assert.equal(asked.text, TEAM_WORDS);
  const r2 = recorder();
  assert.deepEqual(await makeActions({ ...KEY, send: r2.send, confirm: no }).approveTeam('x'), { cancelled: true }); assert.equal(r2.calls.length, 0);
  await assert.rejects(makeActions({ ...KEY, send: recorder().send, confirm: yes }).approveTeam(' '), e => e.message === EMPTY_READ);
  const r3 = recorder((n) => (n === 'report.send' ? { error: 'no internal channel set for this brand - pick one in Settings' } : { ok: true }));
  await assert.rejects(makeActions({ ...KEY, send: r3.send, confirm: yes }).approveTeam('x'), e => /no team channel set/.test(e.message) && e.answer.approved === true);
  /* the worker answers that refusal as HTTP 400, which write() throws: still approved: true, so the panel redraws */
  const r4 = recorder(async (n) => { if (n === 'report.send') throw Object.assign(new Error('no internal channel set for this brand - pick one in Settings'), { status: 400, body: {} }); return { ok: true }; });
  await assert.rejects(makeActions({ ...KEY, send: r4.send, confirm: yes }).approveTeam('x'), e => /^Approved, but not posted/.test(e.message) && e.answer.approved === true);
});

await ok('WRITES-20/24: a made report says missing talking points and days; unchanged prefilled notes are not sent again', async () => {
  const { madeWords } = await import('../pages/reports/panel.js');
  assert.match(madeWords({ ok: true, narrative_error: 'The model timed out' }), /talking points did not come: The model timed out\. Regenerate/);
  assert.match(madeWords({ ok: true, missing_days: 1 }), /missing 1 day in it/);
  assert.equal(madeWords({ ok: true, missing_days: 0, narrative_error: null }), null);
  assert.equal(madeWords({ cancelled: true }), null);
  const r = recorder();
  await makeActions({ ...KEY, send: r.send, confirm: yes, notes0: 'From the call: hold budget.' }).draft('From the call: hold budget.');
  assert.deepEqual(r.calls[0].body, KEY, 'no notes key: the server keeps the meeting source');
  await makeActions({ ...KEY, send: r.send, confirm: yes, notes0: 'From the call: hold budget.' }).draft('From the call: hold budget. Plus gift guide.');
  assert.deepEqual(r.calls[1].body, { ...KEY, notes: 'From the call: hold budget. Plus gift guide.' });
  await makeActions({ ...KEY, send: r.send, confirm: yes, notes0: 'x' }).draft('');
  assert.deepEqual(r.calls[2].body, { ...KEY, notes: '' }, 'an emptied box still clears');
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
  assert.equal(draft.state.text, 'Read drafted'); assert.equal(draft.draft, 'A good week.');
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
  assert.equal(web.scope.label, 'Store sales: Online store only'); assert.equal(web.scope.warn, null);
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
