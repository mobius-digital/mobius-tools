// Offline checks for the call screens (src/callscreen.js). Run: node test-callscreen.mjs
import { _test, handleCalls, reopenCall } from './src/callscreen.js';
import { onActionPlaced } from './src/actions.js';
import { createAsk as realCreateAsk } from './src/requests.js';
const { winnersLosers, callId, parked, typedLines } = _test;
let n = 0, bad = 0;
const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL', m); } };

// 1. Winners beat the ads' own ROAS together; losers fell under it; no attribution = by spend, no losers.
const d = { ads: { floor: 50, top: [{ ad_id: '1', name: 'a', spend: 100 }, { ad_id: '2', name: 'b', spend: 200 }, { ad_id: '3', name: 'c', spend: 50 }, { ad_id: '4', name: 'd', spend: 80 }] },
  attr: { ads: { lastPlatformClick: { 1: { revenue: 400, orders: 4 }, 2: { revenue: 200, orders: 2 }, 4: { revenue: 300, orders: 3 } } } } };
const wl = winnersLosers(d);
ok(Math.abs(wl.bar - 900 / 430) < 1e-9, 'bar = revenue / spend of the attributed ads');
ok(wl.winners.map(x => x.ad_id).join() === '1,4,2', 'best 3 by ROAS, best first');
ok(wl.losers.map(x => x.ad_id).join() === '3' && wl.pool === 4, 'worst after the best 3, worst first; never the same ad twice; an ad with no Triple Whale row reads 0');
const nw = winnersLosers({ ads: { top: [{ ad_id: '9', spend: 10 }] } });
ok(nw.basis === 'spend' && nw.losers.length === 0, 'no attribution = by spend, no losers');

// 2. One row per call: two laptops on the same call open the same row.
ok(callId('monday', '', '2026-10-19') === 'monday:2026-10-19' && callId('client', 'brand_x', '2026-10-19') === 'client:brand_x:2026-10-19', 'call ids');

// 3. Parked briefs: templates, "Test", a bare number, or three weeks in Brief with no due date.
const T = '2026-10-19';
ok(parked({ title: 'UGC/Video Template', num: '381', since: T }, T) && parked({ title: 'Test', num: '1', since: T }, T) && parked({ title: '37', num: '37', since: T }, T), 'template and scratch cards are parked');
ok(!parked({ title: 'Ratchet Precision', num: '259', since: '2026-10-13' }, T), 'a recent brief is not parked');
ok(parked({ title: 'Old idea', num: '5', since: '2026-09-01', due: '' }, T) && !parked({ title: 'Old idea', num: '5', since: '2026-09-01', due: '2026-10-30' }, T), 'three weeks with no due date = parked; a due date keeps it');

// 4. "For the client": one line per typed line, word for word (bullets, dashes and spare spaces tidied), 5 max, empty = none (so Finish falls back to the written lines).
const tl = typedLines('- Three new ads on the Burgundy couch video go live Thursday.\r\n\n  We keep spend flat \u2014 until the new photos land.  \n\u2022 six\nseven\neight\nnine\nten');
ok(tl[0] === 'Three new ads on the Burgundy couch video go live Thursday.' && tl[1] === 'We keep spend flat, until the new photos land.', 'typed lines are kept word for word, bullets and dashes tidied');
ok(tl.length === 5 && tl[4] === 'eight', 'five lines at most, blank lines skipped');
ok(typedLines('').length === 0 && typedLines('  \n ').length === 0 && typedLines(undefined).length === 0, 'an empty box = no lines');

// 5. The routes are the team's: a client login gets 403, no login 401.
const json = (b, s = 200) => ({ status: s, body: b });
const env = { DB: { prepare: () => ({ run: async () => ({}), bind() { return this; }, first: async () => null, all: async () => ({ results: [] }) }) } };
const url = new URL('https://x/api/calls/screen?kind=monday');
let r = await handleCalls({ method: 'GET' }, env, url, '/api/calls/screen', json, { isAdmin: async () => false });
ok(r.status === 401, 'no login = 401');
r = await handleCalls({ method: 'GET' }, env, url, '/api/calls/screen', json, { isAdmin: async () => true, clientScope: () => ({ ids: ['brand_x'] }) });
ok(r.status === 403, 'a client login = 403');
ok((await handleCalls({ method: 'GET' }, env, url, '/api/other', json, {})) === null, 'other paths pass through');

// 6. Reopen (2026-10-26): a finished call goes back to open; Finish again skips what the first Finish made.
{
  const { itemKey, madeKeys, mergeResults } = _test;
  const first = { brands: [{ brand_id: 'b1', tasks: [{ text: 'Ahsan pause the  retargeting' }, { text: 'Write a brief: Couch video', kind: 'team' }], briefs: [{ text: 'Hook test', num: 5 }, { text: 'Failed one', error: 'x' }], asks: [{ text: 'Send photos' }] }], agency: { brand_id: '', tasks: [{ text: 'Cole send calendar' }] }, warnings: [] };
  const k = madeKeys(first);
  ok(k.has(itemKey('b1', 'ahsan pause the retargeting')) && k.has(itemKey('b1', 'Hook test')) && k.has(itemKey('b1', 'Send photos')) && k.has(itemKey('', 'Cole send calendar')), 'made tasks, briefs and requests are keys');
  ok(k.has(itemKey('b1', 'Couch video')), 'a brief that fell back to a task counts as made');
  ok(!k.has(itemKey('b1', 'Failed one')) && !k.has(itemKey('b2', 'Hook test')), 'a failed line can be made again; another brand is separate');
  const m = mergeResults(first, { brands: [{ brand_id: 'b1', tasks: [], briefs: [{ text: 'New one', num: 6 }], asks: [] }, { brand_id: 'b2', tasks: [{ text: 't' }], briefs: [], asks: [] }], agency: null, warnings: ['w'] });
  ok(m.brands.length === 2 && m.brands[0].briefs.length === 3 && m.agency.tasks.length === 1 && m.warnings.join() === 'w', 'the summary adds the second Finish to the first');
  const rows = { 'monday:2026-10-26': { id: 'monday:2026-10-26', kind: 'monday', status: 'finished', state_json: '{"theme":"x"}', result_json: '{}' } };
  const fake = { DB: { prepare: sql => ({ bind: (...a) => ({ first: async () => rows[a[0]] || null, run: async () => { if (/SET status = 'live'/.test(sql)) rows[a[0]].status = 'live'; return {}; } }), first: async () => ({}), all: async () => ({ results: [] }), run: async () => ({}) }) } };
  const ro = await reopenCall(fake, { id: 'monday:2026-10-26' }, 'cole@go-mobius-digital.com');
  ok(ro.status === 'live' && rows['monday:2026-10-26'].status === 'live' && ro.state.theme === 'x', 'reopen sets the call back to open and hands back what was typed');
  let missing = false; try { await reopenCall(fake, { id: 'nope' }, 'x'); } catch (e) { missing = e.status === 404; }
  ok(missing, 'an unknown call = 404');
}

// 7. Calls v2 (2026-11-09): the plan is voted on, never turned into briefs; the new boxes become recap lines.
{
  const { v2Lines } = _test;
  const v = v2Lines({ batches: [{ text: 'Gifting statics', vote: 'y', owner: 'William' }, { text: 'Cyber Monday 60', vote: 'n' }, { text: 'Christmas video', vote: 'c', note: 'make 20, not 60' }, { text: 'gone', on: false }], gplan: [{ text: 'YouTube test', vote: 'y' }], calls: [{ text: 'Cut 389 - 7' }], changes: ['Budget: BFCM 2026 $400 to $500'],
    ideas: [{ text: 'Exploding hybrid head GIF' }, { text: '' }], sends: [{ text: 'Founder inspo to Fela', due: '2026-11-12' }],
    money: { 'BFCM 2026': { m: 'Raise', amt: '$500' }, 'Old CBO': { m: '' } }, diag: { pick: 'Site', txt: 'CTR fine — no sales' }, offer: 'BOGO to Nov 16' });
  ok(v.kept.length === 2 && v.kept.every(x => x.vote !== 'n'), 'a thumbs-down line and a removed line are dropped');
  ok(v.extra[0] === 'Meta plan approved: Gifting statics (William)' && v.extra[1] === 'Meta plan needs changes: Christmas video. Change: make 20, not 60', 'approved and changes lines, with the note');
  ok(v.extra.includes('Google plan (Radhesh) approved: YouTube test') && v.extra.includes('For the media buyer: Cut 389 - 7') && v.extra.includes('Changed on the call: Budget: BFCM 2026 $400 to $500'), 'Google plan, buyer calls, changes made on the call');
  ok(v2Lines({ batches: [{ text: 'x', vote: 'y' }] }, { meta: 'Noma' }).extra[0] === 'Meta plan (Noma) approved: x', 'the strategist is named');
  ok(v.extra.includes('Idea: Exploding hybrid head GIF') && v.extra.includes('We send the client: Founder inspo to Fela by 2026-11-12'), 'ideas and sends');
  ok(v.extra.includes('Money: Raise BFCM 2026 to $500 a day') && !v.extra.some(x => x.includes('Old CBO')), 'money moves, an unset one left out');
  ok(v.extra.includes('Ads or site: Site. CTR fine, no sales') && v.extra.includes('Live offer on the site: BOGO to Nov 16'), 'the read and the offer, no em dashes');
}

// 8. v6 Meetings (2026-12-01): one box at a time (applyOps), compare and swap on rev, the quiet v6 Finish.
{
  const { applyOps, withRids, callBrands, saveOps } = _test;
  const B = new Set(['brand_a', 'brand_b']);
  const throws400 = (fn, m) => { let s = 0; try { fn(); } catch (e) { s = e.status; } ok(s === 400, m); };

  // two people, two boxes: both kept
  let st = applyOps({}, [{ path: ['brands', 'brand_a', 'jobs'], upsert: { rid: 'r1', text: 'Ahsan new hooks', owner: 'Ahsan', due: '2026-12-03' } }], B);
  st = applyOps(st, [{ path: ['brands', 'brand_a', 'client'], set: 'Three new ads go live Thursday.\nWe keep spend flat.' }], B);
  ok(st.brands.brand_a.jobs[0].text === 'Ahsan new hooks' && st.brands.brand_a.client.includes('\n'), 'two boxes on one brand, both kept, line breaks kept in a text box');
  // same list, two rows: both kept
  st = applyOps(st, [{ path: ['brands', 'brand_a', 'jobs'], upsert: { rid: 'r2', text: 'Noma budget check' } }], B);
  ok(st.brands.brand_a.jobs.map(x => x.rid).join() === 'r1,r2', 'same list, two rows from two people, both kept');
  // a partial upsert edits only what it sends
  st = applyOps(st, [{ path: ['brands', 'brand_a', 'jobs'], upsert: { rid: 'r1', owner: 'Noma' } }], B);
  ok(st.brands.brand_a.jobs[0].text === 'Ahsan new hooks' && st.brands.brand_a.jobs[0].owner === 'Noma' && st.brands.brand_a.jobs[0].due === '2026-12-03', 'an upsert changes only the fields it sends');
  // remove
  st = applyOps(st, [{ path: ['brands', 'brand_a', 'jobs'], remove: 'r1' }], B);
  ok(st.brands.brand_a.jobs.length === 1 && st.brands.brand_a.jobs[0].rid === 'r2', 'remove takes one row out');
  ok(st.brands.brand_a.edited === true, 'a brand typed on is marked edited (the old screen stops seeding it)');
  // top level boxes
  st = applyOps(st, [{ path: ['theme'], set: 'Cyber week' }, { path: ['agency'], upsert: { rid: 'g1', text: 'Cole send the calendar' } }, { path: ['news'], set: 'New store opens' }, { path: ['promised'], upsert: { rid: 'p1', text: 'Mockups by Friday' } }, { path: ['asks'], upsert: { rid: 'k1', text: 'Send the new photos', on: true } }], B);
  ok(st.theme === 'Cyber week' && st.agency[0].text === 'Cole send the calendar' && st.news === 'New store opens' && st.promised.length === 1 && st.asks[0].on === true, 'theme, news, agency, promised and asks');
  // the state passed in is not changed
  const before = { brands: { brand_a: { jobs: [{ rid: 'x', text: 'a' }] } } };
  applyOps(before, [{ path: ['brands', 'brand_a', 'jobs'], remove: 'x' }], B);
  ok(before.brands.brand_a.jobs.length === 1, 'applyOps is pure');
  // refused
  throws400(() => applyOps({}, [{ path: ['brands', 'brand_zz', 'jobs'], upsert: { rid: 'r', text: 'x' } }], B), 'an unknown brand is refused');
  throws400(() => applyOps({}, [{ path: ['brands', 'brand_a', 'batches'], upsert: { rid: 'r', text: 'x' } }], B), 'a box v6 does not own is refused (batches)');
  throws400(() => applyOps({}, [{ path: ['parsed'], set: 'x' }], B), 'a top level key that is not a box is refused');
  throws400(() => applyOps({}, [{ path: ['brands', 'brand_a'], set: 'x' }], B), 'a short path is refused');
  throws400(() => applyOps({}, [{ path: ['theme'], upsert: { rid: 'r', text: 'x' } }], B), 'a text box refuses upsert');
  throws400(() => applyOps({}, [{ path: ['agency'], set: 'x' }], B), 'a list box refuses set');
  throws400(() => applyOps({}, [{ path: ['agency'], upsert: { rid: 'bad id!', text: 'x' } }], B), 'a row id must be plain');
  throws400(() => applyOps({}, [], B), 'no ops is refused');
  throws400(() => applyOps({}, [{ path: ['brands', '__proto__', 'jobs'], upsert: { rid: 'r', text: 'x' } }], B), 'a made up brand key is refused');
  // dashes tidied
  const dash = applyOps({}, [{ path: ['agency'], upsert: { rid: 'd', text: 'Raise it ' + String.fromCharCode(0x2014) + ' if MER holds' } }], B);
  ok(dash.agency[0].text === 'Raise it, if MER holds', 'no em dashes in a saved row');
  // old rows (no rid) get a stable rid the page can send back
  const legacy = { brands: { brand_a: { asks: [{ text: 'From Slack', from: 'slack' }] } } };
  const r1 = withRids(legacy).brands.brand_a.asks[0].rid, r2 = withRids(legacy).brands.brand_a.asks[0].rid;
  ok(r1 && r1 === r2 && !legacy.brands.brand_a.asks[0].rid, 'a row from the old screen gets the same rid on every read, the state is not changed');
  const edited = applyOps(legacy, [{ path: ['brands', 'brand_a', 'asks'], upsert: { rid: r1, on: false } }], B);
  ok(edited.brands.brand_a.asks.length === 1 && edited.brands.brand_a.asks[0].on === false && edited.brands.brand_a.asks[0].text === 'From Slack', 'that rid edits the old row in place');

  // call order: the server list first, others last by name, SKIP brands out
  const cb = callBrands([{ act_id: 'brand_zed', name: 'Zed' }, { act_id: 'brand_lucky_golf', name: 'Lucky Golf' }, { act_id: 'brand_dartee_golf', name: 'Dartee' }, { act_id: 'brand_abc', name: 'Abc' }]);
  ok(cb.map(x => x.act_id).join() === 'brand_dartee_golf,brand_lucky_golf,brand_abc,brand_zed' && cb[0].strat === 'Noma' && cb[1].strat === 'Ahsan' && cb[2].strat === '', 'brands in call order with their strategist, others last by name');

  /* ---- a real SQLite (node:sqlite) behind the routes ---- */
  const { DatabaseSync } = await import('node:sqlite');
  const fs = await import('node:fs');
  const db = new DatabaseSync(':memory:');
  const bindSql = sql => sql.replace(/\?(\d+)/g, (_, n) => ':p' + n);
  const vals = a => Object.fromEntries(a.map((v, i) => ['p' + (i + 1), v === undefined ? null : typeof v === 'boolean' ? +v : v]));
  const SQL_LOG = [];
  let hook = null;
  const stmt = sql => { let args = []; const st = () => db.prepare(bindSql(sql)); SQL_LOG.push(sql); return { bind(...a) { args = a; return this; }, async first() { return st().get(vals(args)) || null; }, async all() { return { results: st().all(vals(args)) }; }, async run() { if (hook) await hook(sql, args); const r = st().run(vals(args)); return { meta: { changes: r.changes } }; } }; };
  for (const q of fs.readFileSync(new URL('./schema.sql', import.meta.url), 'utf8').replace(/--[^\n]*/g, '').split(/;\s*(?:\n|$)/)) { try { if (q.trim()) db.exec(q); } catch { /* fine */ } }
  /* ensureCalls already ran on the fake DB in section 5 (module flag), so the table is made here as it is live */
  db.exec(`CREATE TABLE IF NOT EXISTS p_call (id TEXT PRIMARY KEY, kind TEXT NOT NULL, act_id TEXT NOT NULL DEFAULT '', date TEXT NOT NULL, title TEXT,
    state_json TEXT, status TEXT NOT NULL DEFAULT 'live', started_by TEXT, started_at TEXT, updated_by TEXT, updated_at TEXT,
    finished_by TEXT, finished_at TEXT, meeting_id TEXT, result_json TEXT)`);
  db.exec(`ALTER TABLE p_call ADD COLUMN rev INTEGER DEFAULT 0`);
  const env = { DB: { prepare: stmt, async batch(l) { const o = []; for (const s of l) o.push(await s.run()); return o; } }, ANTHROPIC_API_KEY: 'test-key' };
  const hits = [];
  const BRANDS = [{ act_id: 'brand_a', name: 'Alpha', slack_channel: 'C_A' }, { act_id: 'brand_b', name: 'Beta', slack_channel: 'C_B' }];
  const trap = name => async () => { hits.push(name); throw new Error(name + ' must not be called'); };
  const asks = [];
  const d = { listBrands: async () => BRANDS, centralDate: () => '2026-11-30', isAdmin: async () => true, clientScope: () => null, sessionEmail: async () => 'cole@example.com',
    createAsk: async (e, act, text, body, who) => { asks.push({ act, text }); return realCreateAsk(e, {}, act, text, body, who); },
    slackPost: trap('slackPost'), slackSyncReport: trap('slackSyncReport'), xfetch: trap('xfetch'), draftReportRead: trap('draftReportRead') };
  /* the place hook worker.js registers (Cole's calendar block: a model call and a Google Calendar write) */
  onActionPlaced(async (e, row) => { hits.push('place:' + (row.owner || '')); return null; });
  const real = globalThis.fetch;
  globalThis.fetch = async () => { hits.push('fetch'); throw new Error('no network'); };
  const call = async (method, path, body) => {
    const u = new URL('https://x' + path);
    const req = { method, json: async () => body || {} };
    return handleCalls(req, env, u, u.pathname, (b, s = 200) => ({ status: s, body: b }), d);
  };

  // open: the row and nothing else
  let r = await call('GET', '/api/calls/open?kind=monday');
  ok(r.status === 200 && r.body.call.id === 'monday:2026-11-30' && r.body.call.rev === 0 && r.body.brands.length === 2 && Array.isArray(r.body.team), 'GET /api/calls/open opens the Monday row with rev, brands and team');
  ok(!hits.length, 'opening a call makes no Slack, model or network call');
  r = await call('GET', '/api/calls/open?kind=client&act=brand_b');
  ok(r.status === 200 && r.body.call.id === 'client:brand_b:2026-11-30' && r.body.call.kind === 'client', 'a client call opens for one brand');
  r = await call('GET', '/api/calls/open?kind=client&act=brand_zz');
  ok(r.status === 400, 'a client call for an unknown brand is refused');
  r = await call('GET', '/api/calls/open?id=monday:2026-11-30');
  ok(r.status === 200 && r.body.call.id === 'monday:2026-11-30' && !r.body.brands, '?id= re-reads one row');

  // ops save and the rev
  const ID = 'monday:2026-11-30';
  r = await call('PUT', '/api/calls/state', { id: ID, ops: [{ path: ['brands', 'brand_a', 'jobs'], upsert: { rid: 'j1', text: 'Ahsan new hooks for X' } }] });
  ok(r.status === 200 && r.body.ok && r.body.rev === 1 && r.body.state.brands.brand_a.jobs.length === 1, 'an op save answers ok, the new rev and the state');
  r = await call('PUT', '/api/calls/state', { id: ID, ops: [{ path: ['brands', 'brand_zz', 'jobs'], upsert: { rid: 'j1', text: 'x' } }] });
  ok(r.status === 400, 'a bad op is a 400 through the route');

  // two writers: B saves between A's read and A's write; the swap fails once, A reloads and both lines are kept
  let raced = false;
  hook = async (sql) => {
    if (!raced && /COALESCE\(rev, 0\) = \?5/.test(sql)) {
      raced = true;
      hook = null;
      await saveOps(env, d, ID, [{ path: ['brands', 'brand_a', 'client'], set: 'Tell them: new ads Thursday' }], 'noma@example.com');
      hook = async () => {};
    }
  };
  const a = await saveOps(env, d, ID, [{ path: ['brands', 'brand_b', 'jobs'], upsert: { rid: 'j2', text: 'Noma task on Y' } }], 'ahsan@example.com');
  hook = null;
  const row = JSON.parse(db.prepare(`SELECT state_json, rev FROM p_call WHERE id = ?`).get(ID).state_json);
  ok(raced && a.rev === 3 && row.brands.brand_a.jobs.length === 1 && row.brands.brand_a.client === 'Tell them: new ads Thursday' && row.brands.brand_b.jobs[0].text === 'Noma task on Y', 'two writers at once: the swap retries and all three lines are kept');
  // the old screen's whole state save on a call typed in v6 is refused (it would wipe every v6 box); no state = 400
  const revBefore = db.prepare(`SELECT rev FROM p_call WHERE id = ?`).get(ID).rev;
  r = await call('PUT', '/api/calls/state', { id: ID, state: { theme: 'stale copy' } });
  ok(r.status === 409 && db.prepare(`SELECT rev FROM p_call WHERE id = ?`).get(ID).rev === revBefore && row.v6 === true, 'a whole state save on a v6 call is refused and changes nothing');
  r = await call('PUT', '/api/calls/state', { id: ID });
  ok(r.status === 400, 'a save with neither ops nor a state is refused');
  ok(_test.applyOps({ agency: [{ rid: '7', text: 'x' }] }, [{ path: ['agency'], upsert: { rid: 7, owner: 'Sam' } }], new Set()).agency.length === 1, 'a numeric rid edits its row, never adds a second');
  // always beaten: 409 after 5 tries
  hook = async (sql) => { if (/COALESCE\(rev, 0\) = \?5/.test(sql)) db.prepare(`UPDATE p_call SET rev = rev + 1 WHERE id = ?`).run(ID); };
  r = await call('PUT', '/api/calls/state', { id: ID, ops: [{ path: ['theme'], set: 'x' }] });
  hook = null;
  ok(r.status === 409, 'a save beaten five times answers 409');

  // v6 Finish: tasks, asks, This week; no Slack, no model, no brief note, no read draft
  db.exec(`INSERT INTO reports (act_id, period, period_start, period_end, status, data_json) VALUES ('brand_a', 'weekly', '2026-11-23', '2026-11-29', 'draft', '{"totals":{"sales":100}}'), ('brand_a', 'monthly', '2026-11-01', '2026-11-30', 'draft', '{}')`);
  await call('PUT', '/api/calls/state', { id: ID, ops: [
    { path: ['brands', 'brand_a', 'asks'], upsert: { rid: 'k1', text: 'Send the Black Friday photos' } },
    { path: ['brands', 'brand_a', 'plan'], set: 'Our private plan' }, { path: ['brands', 'brand_a', 'read'], set: 'Team only note' },
    { path: ['agency'], upsert: { rid: 'g1', text: 'Cole send the calendar', owner: 'Cole' } },
  ] });
  // the old screen's Finish on a v6 call is refused, and the row stays open
  r = await call('POST', '/api/calls/finish', { id: ID });
  ok(r.status === 409 && db.prepare(`SELECT status FROM p_call WHERE id = ?`).get(ID).status === 'live' && !hits.length, 'the old Finish on a v6 call is refused, nothing made');
  const logFrom = SQL_LOG.length;
  r = await call('POST', '/api/calls/finish', { id: ID, v6: true, recap: 'must be ignored' });
  ok(r.status === 200 && r.body.ok, 'a v6 Finish answers ok');
  ok(!hits.length, 'a v6 Finish calls no Slack, no model, no network and no place hook (a task owned by Cole included)');
  const acts = db.prepare(`SELECT act_id, text FROM p_action ORDER BY text`).all();
  ok(acts.length === 3 && acts.some(x => x.text === 'Ahsan new hooks for X') && acts.some(x => x.act_id === 'brand_b') && acts.some(x => x.act_id === '' && /calendar/.test(x.text)), 'the typed tasks became Tasks, the agency one too');
  ok(asks.length === 1 && asks[0].act === 'brand_a' && asks[0].text === 'Send the Black Friday photos', 'the ask went to Requests');
  const wk = JSON.parse(db.prepare(`SELECT data_json FROM reports WHERE act_id = 'brand_a' AND period = 'weekly'`).get().data_json);
  ok(wk.this_week.join() === 'Tell them: new ads Thursday' && wk.need_from_you.join() === 'Send the Black Friday photos' && wk.totals.sales === 100, 'Tell the client and the ask landed on the open weekly draft, numbers untouched');
  const later = SQL_LOG.slice(logFrom).join('\n');
  ok(!/slack_fyi/.test(later) && !/briefNote/.test(later) && !/p_report_read/.test(later), 'no roundup line, no Daily Brief note, no read draft row');
  const notes = JSON.parse(db.prepare(`SELECT notes_json FROM p_meeting WHERE id = ?`).get('live_monday_2026_11_30').notes_json);
  ok(!JSON.stringify(notes).includes('Our private plan') && !JSON.stringify(notes).includes('Team only note') && notes.brands.every(b => !b.decisions.length), 'the plan and the team notes stay in the call row');
  const fin = db.prepare(`SELECT status FROM p_call WHERE id = ?`).get(ID);
  ok(fin.status === 'finished', 'the call is finished');

  // reopen, one more task, Finish: only the new task is made
  await reopenCall(env, { id: ID }, 'cole@example.com');
  /* and every Tell the client line and the ask on brand_a deleted */
  await call('PUT', '/api/calls/state', { id: ID, ops: [{ path: ['brands', 'brand_b', 'jobs'], upsert: { rid: 'j9', text: 'One more task' } }, { path: ['brands', 'brand_a', 'client'], set: '' }, { path: ['brands', 'brand_a', 'asks'], remove: 'k1' }] });
  r = await call('POST', '/api/calls/finish', { id: ID, v6: true });
  const acts2 = db.prepare(`SELECT text FROM p_action`).all();
  ok(r.status === 200 && acts2.length === 4 && acts2.filter(x => x.text === 'One more task').length === 1 && !hits.length, 'reopen and Finish again makes only the new task, still quiet');
  const wk2 = JSON.parse(db.prepare(`SELECT data_json FROM reports WHERE act_id = 'brand_a' AND period = 'weekly'`).get().data_json);
  ok(wk2.this_week.length === 0 && wk2.need_from_you.length === 0 && wk2.totals.sales === 100, 'Tell the client lines deleted after a Reopen come off the weekly draft too');

  // two Finish presses at once: one finishes, the other is told someone else is, every line made once
  await call('PUT', '/api/calls/state', { id: 'client:brand_b:2026-11-30', ops: [{ path: ['promised'], upsert: { rid: 'p1', text: 'Mockups by Friday' } }] });
  const nBefore = db.prepare(`SELECT COUNT(*) AS n FROM p_action`).get().n;
  const both = await Promise.all([call('POST', '/api/calls/finish', { id: 'client:brand_b:2026-11-30', v6: true }), call('POST', '/api/calls/finish', { id: 'client:brand_b:2026-11-30', v6: true })]);
  ok(both.map(x => x.status).sort().join() === '200,409' && db.prepare(`SELECT COUNT(*) AS n FROM p_action`).get().n === nBefore + 1, 'two Finish presses at once make each line once');

  // an empty v6 call finishes
  await call('GET', '/api/calls/open?kind=client&act=brand_a');
  r = await call('POST', '/api/calls/finish', { id: 'client:brand_a:2026-11-30', v6: true });
  ok(r.status === 200 && r.body.empty === true && r.body.result.brands.length === 0, 'an empty v6 call finishes with nothing made');
  ok(db.prepare(`SELECT status FROM p_call WHERE id = ?`).get('client:brand_a:2026-11-30').status === 'finished', 'and is marked finished');

  // the old Finish (no flag) behaves as before: an empty call is refused, and a typed one still drafts and syncs
  db.exec(`INSERT INTO p_call (id, kind, act_id, date, title, state_json, status) VALUES ('monday:2026-11-23', 'monday', '', '2026-11-23', 'Monday call', '{}', 'live')`);
  r = await call('POST', '/api/calls/finish', { id: 'monday:2026-11-23' });
  ok(r.status === 400 && /Nothing was typed/.test(r.body.error) && db.prepare(`SELECT status FROM p_call WHERE id = ?`).get('monday:2026-11-23').status === 'live', 'the old Finish still refuses an empty call, and the row stays open');
  const oldRev = db.prepare(`SELECT rev FROM p_call WHERE id = ?`).get('monday:2026-11-23').rev || 0;
  r = await call('PUT', '/api/calls/state', { id: 'monday:2026-11-23', state: {} });
  ok(r.status === 200 && db.prepare(`SELECT rev FROM p_call WHERE id = ?`).get('monday:2026-11-23').rev === oldRev + 1, 'the old whole state save still works on an old call and bumps rev');
  db.prepare(`UPDATE p_call SET state_json = ? WHERE id = 'monday:2026-11-23'`).run(JSON.stringify({ brands: { brand_a: { read: 'Sales up', jobs: [{ text: 'Old screen task' }] } } }));
  r = await call('POST', '/api/calls/finish', { id: 'monday:2026-11-23' });
  ok(r.status === 200 && hits.includes('xfetch') && hits.includes('slackSyncReport') && hits.includes('draftReportRead') && hits.includes('place:'), 'the old Finish still writes This week with the model, syncs the Slack card and runs the place hook');
  const oldNotes = JSON.parse(db.prepare(`SELECT notes_json FROM p_meeting WHERE id = ?`).get('live_monday_2026_11_23').notes_json);
  ok(oldNotes.brands[0].decisions.includes('Sales up'), 'the old Finish keeps the read as a decision');

  // R2: a Finish cut off mid-request leaves 'finishing'; the claim expires after CLAIM_MS
  const CID = 'client:brand_a:2026-12-01';
  const old = new Date(Date.now() - _test.CLAIM_MS - 60e3).toISOString(), fresh = new Date().toISOString();
  db.prepare(`INSERT INTO p_call (id, kind, act_id, date, title, state_json, status, updated_at, rev) VALUES (?, 'client', 'brand_a', '2026-12-01', 'Alpha client call', ?, 'finishing', ?, 3)`)
    .run(CID, JSON.stringify({ v6: true, promised: [{ rid: 'p1', text: 'Send the mockups' }], asks: [{ rid: 'k1', text: 'Logo files please' }] }), fresh);
  r = await call('POST', '/api/calls/finish', { id: CID, v6: true });
  ok(r.status === 409, 'a Finish running now (fresh claim) is not taken over');
  r = await call('PUT', '/api/calls/state', { id: CID, ops: [{ path: ['news'], set: 'x' }] });
  ok(r.status === 400, 'a save on a fresh claim waits (400, the page keeps the typing)');
  ok((await reopenCall(env, { id: CID }, 'cole@example.com')).status === 'finishing', 'Reopen leaves a fresh claim alone');
  /* the cut-off Finish had already made the task and the ask before it died */
  const mid = 'live_client_brand_a_2026_12_01';
  db.prepare(`INSERT INTO p_action (id, act_id, text, owner, owner_email, due, kind, status, source, source_id, created_at) VALUES ('half1', 'brand_a', 'Send the mockups', '', '', '', 'team', 'open', 'meeting', ?, ?)`).run(mid, fresh);
  await realCreateAsk(env, {}, 'brand_a', 'Logo files please', 'Agreed on 2026-12-01 (Alpha client call).', 'cole@example.com');
  db.prepare(`UPDATE p_call SET updated_at = ? WHERE id = ?`).run(old, CID);
  ok((await reopenCall(env, { id: CID }, 'cole@example.com')).status === 'live', 'Reopen takes a stale claim back');
  db.prepare(`UPDATE p_call SET status = 'finishing', updated_at = ? WHERE id = ?`).run(old, CID);
  r = await call('PUT', '/api/calls/state', { id: CID, ops: [{ path: ['news'], set: 'New store' }] });
  ok(r.status === 200, 'a save takes a stale claim back');
  db.prepare(`UPDATE p_call SET status = 'finishing', updated_at = ? WHERE id = ?`).run(old, CID);
  const askN = () => db.prepare(`SELECT COUNT(*) AS n FROM p_request WHERE act_id = 'brand_a' AND title = 'Logo files please'`).get().n;
  const taskN = () => db.prepare(`SELECT COUNT(*) AS n FROM p_action WHERE text = 'Send the mockups'`).get().n;
  r = await call('POST', '/api/calls/finish', { id: CID, v6: true });
  ok(r.status === 200 && db.prepare(`SELECT status FROM p_call WHERE id = ?`).get(CID).status === 'finished', 'a new Finish takes a stale claim and finishes');
  ok(taskN() === 1 && askN() === 1, 'the re-run after a half-done Finish makes no second task and no second ask');
  globalThis.fetch = real;
}

// 12. Where the meeting is (2026-12-18): the clock, the step and the steps moved past live on the call.
{
  const { applyOps } = _test;
  let st = applyOps({}, [{ path: ['run'], run: { clock: { at: '2026-12-18T15:00:00.000Z', min: 45, held: null }, step: 'scoreboard', step_at: '2026-12-18T15:00:00.000Z' } }], []);
  ok(st.run && st.run.clock.at === '2026-12-18T15:00:00.000Z' && st.run.clock.min === 45 && st.run.step === 'scoreboard', 'run: clock and step saved');
  st = applyOps(st, [{ path: ['run'], run: { step: 'harbor-and-pine', step_at: '2026-12-18T15:10:00.000Z', done: ['scoreboard', 'scoreboard', 'Bad Id!'] } }], []);
  ok(st.run.clock.min === 45 && st.run.step === 'harbor-and-pine' && JSON.stringify(st.run.done) === '["scoreboard"]', 'run: a patch keeps the clock, done is cleaned');
  st = applyOps(st, [{ path: ['run'], run: { clock: { at: 'not a date', min: 7, held: 120000 } } }], []);
  ok(st.run.clock.at === null && st.run.clock.min === 45 && st.run.clock.held === 120000, 'run: a bad start is dropped, a bad length keeps the old one');
  let threw = false; try { applyOps({}, [{ path: ['run'], set: 'x' }], []); } catch (e) { threw = e.status === 400; }
  ok(threw, 'run: a text op on the place is refused');
  st = applyOps({}, [{ path: ['run'], run: { spent: { scoreboard: 120000, 'Bad Id': 5, agency: -1, finish: 99 * 3600e3 } } }], []);
  ok(JSON.stringify(st.run.spent) === '{"scoreboard":120000}', 'run: minutes per step kept, junk dropped');
}

console.log(`${n - bad}/${n} passed`);
process.exit(bad ? 1 : 0);
