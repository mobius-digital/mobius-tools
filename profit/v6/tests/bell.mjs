// node tests/bell.mjs (from profit/v6). The ONE count: the bell's rows here equal v5 bell.js on the same answers
// (v5 is imported and run on them), for three sample people; a client and See as client; a failed source; every
// address; ticking a task. No DOM, no network.
import assert from 'node:assert/strict';
import { ok, done, useFixtures } from './_fixtures.mjs';

/* v5's config reads the address and storage when it loads: give node both before the import */
const mem = new Map();
globalThis.location = globalThis.location || { search: '', hostname: 'localhost', hash: '', pathname: '/' };
globalThis.localStorage = globalThis.localStorage || { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k) };
globalThis.sessionStorage = globalThis.sessionStorage || globalThis.localStorage;
const V5 = await import('../../v5/bell.js');
const M = await import('../bell-model.js');
const R = await import('../pages/my-day/reads.js');
const { resetSample, breakSample, PEOPLE } = await import('../pages/my-day/sample.js');
const { loadBell, bellArgs, bellWrite, forgetWaiting, loadWaiting } = await import('../bell.js');
const { session, setSession } = await import('../session.js');
const { setWriter } = await import('../write.js');
const { lineOf, movedRoute } = await import('../menu.js');
const { BUILT } = await import('../router.js');

await useFixtures();
const ME = session().me, BRANDS = session().brands;
const as = (email, extra = {}) => { forgetWaiting(); setSession({ me: { ...ME, email, role: (PEOPLE.find(p => p.email === email) || {}).role || 'team' }, brands: BRANDS, asClient: false, ...extra }); };

/* the answers one person's bell is made from, read the same way bell.js reads them */
async function answers(email) {
  const [mw, n, w] = await Promise.all([R.myWork(email), R.notices(email), R.waitingAnswers()]);
  return { mywork: mw.data, notices: n.data, waiting: w };
}
/* v5's bell on those answers: its own functions in its own order (v5 loadBell + withNotices, bell.js:152-188) */
function v5Bell(a, brands) {
  const mine = V5.fromMyWork(a.mywork);
  const agency = V5.waitingRows(V5.waitingFrom(a.waiting, brands));
  const x = V5.noticeRows(a.notices, { brands, brand: null, client: false });
  const alerts = x.needs.filter(r => r.urgent), rest = x.needs.filter(r => !r.urgent);
  return { needs: [...alerts, ...rest, ...mine.needs, ...agency], watching: [...mine.watching, ...x.watching], done: [...mine.done, ...x.done] };
}
/* v6 late rows add since when ("late, was due Fri, Dec 4"; audit 12-06), so the v5 comparison reads the first word.
   v6 alerts say "today" or "since 2 days ago" where v5 said "since today" / "since 2 days": compared as one */
const since = w => w.replace(/^since (.*?)(?: ago)?$/, (m, a) => (a === 'today' ? 'today' : 'since ' + a));
const words = rows => rows.map(r => [[].concat(r.text).map(p => (p && p.b) || p).join(''), r.brand, r.by, /^late/.test(r.when || '') ? 'late' : since(String(r.when || '').replace(/\d{4}-\d\d-\d\d/, M.dueWord))].join(' | '));
/* the ad suggestion row: the copy rule ("Suggestions") and the mode decide its words, so only its count, place and
   brand are compared with v5; every other row is compared word for word */
const shape = rows => rows.map(r => (r.kind === 'calls' ? ['SUGGESTIONS', r.n, r.brand, r.when].join(' | ') : words([r])[0]));

resetSample();
for (const p of PEOPLE) {
  await ok(p.name + ': needs, watching and done equal v5 in length and text; the count is v5 needs.length', async () => {
    as(p.email);
    const a = await answers(p.email);
    const v5 = v5Bell(a, BRANDS);
    const v6 = M.bellFrom({ mywork: a.mywork, notices: a.notices, waiting: M.waitingFrom(a.waiting, BRANDS, { built: BUILT }) }, { brands: BRANDS, built: BUILT });
    for (const k of ['needs', 'watching', 'done']) assert.deepEqual(shape(v6[k]), shape(v5[k]), k);
    assert.ok(v6.needs.some(r => r.kind === 'calls'), 'the sample has ad suggestion rows');
    const loaded = await loadBell(bellArgs());
    /* v6 adds Production team alerts (2026-12-07), which v5 never had: v5's count is every other row */
    const prodRows = loaded.needs.filter(r => r.prod).length;
    assert.equal(M.countOf(loaded) - prodRows, v5.needs.length);
    assert.ok(v5.needs.length > 0, 'the sample person has something waiting');
  });
}
await ok('the three people get three different counts (the sample world is not one list)', async () => {
  const n = [];
  for (const p of PEOPLE) { as(p.email); n.push(M.countOf(await loadBell(bellArgs()))); }
  assert.equal(new Set(n).size, 3, n.join(', '));
});
await ok('grouping: two or more late or due tasks are ONE row; a nudge never counts', async () => {
  as('sam@example.com');
  const b = await loadBell(bellArgs());
  const g = b.needs.find(r => r.items);
  assert.equal(g.text, '2 tasks late, 1 due today');
  assert.equal(g.items.length, 3);
  assert.ok(!b.needs.some(r => /plan for today is not in/.test(r.text)));
});
await ok('a client: its own asks and notices only; no alert, no agency row, no team name', async () => {
  const nl = BRANDS.find(b => b.id === 'brand_northlake_golf');
  forgetWaiting();
  setSession({ me: { ...ME, email: 'pat@example.com', role: 'client' }, brands: [nl], asClient: false });
  const b = await loadBell(bellArgs());
  const all = [...b.needs, ...b.watching, ...b.done];
  assert.ok(all.length > 0);
  assert.ok(!all.some(r => r.urgent || r.agency || (r.notice && r.notice.kind === 'alert')), 'no alert, no agency row');
  for (const r of all) assert.ok(['Approval', 'Ask', 'Request', 'From your team'].includes(r.by), r.by);
  for (const r of all) assert.equal(r.who, null);
  assert.ok(!all.some(r => /Copper Kettle/.test(r.brand)), 'only its own brand');
  /* v5 on the same notices, client */
  const n = (await R.notices('pat@example.com', { client: true })).data;
  assert.deepEqual(words(M.noticeRows(n, { brands: [nl], brand: nl, client: true }).needs), words(V5.noticeRows(n, { brands: [nl], brand: nl, client: true }).needs));
});
await ok('See as client: zero rows and the note', async () => {
  as('sam@example.com', { asClient: true });
  const b = await loadBell(bellArgs());
  assert.equal(M.countOf(b) + b.watching.length + b.done.length, 0);
  assert.equal(b.error, M.AS_CLIENT_NOTE);
});
await ok('one failed source leaves the rest and names itself', async () => {
  as('sam@example.com');
  const before = await loadWaiting({ brands: BRANDS });
  assert.deepEqual(before.failed, []);
  breakSample('production'); forgetWaiting();
  const w = await loadWaiting({ brands: BRANDS });
  assert.deepEqual(w.failed, ['creative']);
  assert.equal(w.items.length, before.items.filter(i => i.kind !== 'review' && i.kind !== 'load').length);
  breakSample('production', false);
  breakSample('mywork'); forgetWaiting();
  const b = await loadBell(bellArgs());
  assert.ok(/could not be read/.test(b.error));
  assert.ok(b.needs.some(r => r.agency), 'the agency rows stay');
  breakSample('mywork', false); forgetWaiting();
  /* and v5 says the same on a missing answer (its "ad calls" reads "ad suggestions" here, the copy rule) */
  assert.deepEqual(M.waitingFrom({}, BRANDS).failed, V5.waitingFrom({}, BRANDS).failed.map(x => (x === 'ad calls' ? 'ad suggestions' : x)));
});
await ok('every address is a v6 page or an outside link, never the old app (audit 12-06)', async () => {
  const hrefs = [];
  for (const p of PEOPLE) { as(p.email); const b = await loadBell(bellArgs()); for (const k of ['needs', 'watching', 'done']) for (const r of b[k]) if (r.btn) hrefs.push(r.btn.href); }
  for (const to of ['my-day', 'notifications', 'calls', 'send', 'war', 'review', 'load', 'requests', 'client-requests', 'card', 'onboard', 'alert']) {
    hrefs.push(M.hrefFor({ to, act_id: 'brand_northlake_golf', row: 'nt_x' }, BRANDS, BUILT), M.hrefFor({ to }, BRANDS, new Set()));
  }
  hrefs.push(M.hrefFor({ to: 'alert', page: 'a-status/index' }, BRANDS), M.hrefFor({ v5: '#/brand/northlake-golf/meta/live-now' }, BRANDS));
  assert.ok(hrefs.length > 20);
  /* an ad row for a brand not in the session opens Approvals; the bell's Open Integrations opens v6 Agency settings */
  assert.equal(M.hrefFor({ to: 'calls', act_id: 'brand_unknown' }, BRANDS, new Set()), '#/agency/all/approvals/index');
  assert.equal(M.hrefFor({ v5: '#/agency/all/a-settings/integrations' }, BRANDS), '#/agency/all/settings/index?s=connections');
  assert.equal(M.hrefFor({ v5: '#/agency/all/a-production/pipeline' }, BRANDS), '#/agency/all/production/index');
  assert.equal(M.hrefFor({ to: 'load', act_id: 'brand_northlake_golf' }, BRANDS), '#/brand/northlake-golf/creative/production');
  for (const v5 of ['#/agency/all/a-calendar/index', '#/agency/all/a-clients/new', '#/agency/all/a-creators/to-review', '#/agency/all/a-creators/by-brand', '#/brand/northlake-golf/meta/load-ads', '#/brand/northlake-golf/get-started/index', '#/agency/all/a-whatever/x'])
    hrefs.push(M.hrefFor({ v5 }, BRANDS));
  for (const u of hrefs) {
    assert.ok(typeof u === 'string' && u, 'an address');
    if (/^https?:\/\//.test(u)) continue;
    assert.ok(!/v5\//.test(u), 'never the old app: ' + u);
    const m = /^#\/(brand|agency)\/([^/?]+)\/([a-z-]+)\/([a-z-]+)(\?.*)?$/.exec(u);
    assert.ok(m, 'v6 address: ' + u);
    /* Menu v2: an old address (Creative > Production, My day) opens its new place in the new look (router normalise) */
    const mv = movedRoute(m[3], m[4]);
    const line = lineOf(mv ? mv.line : m[3]);
    assert.ok(line, 'a v6 line: ' + u);
    assert.ok(line.id === 'ads' || line.tabs.some(t => t.id === (mv ? mv.tab : m[4])), 'a v6 tab: ' + u);
    assert.ok(BUILT.has(m[3] + '/' + m[4]), 'a built v6 page, never the placeholder: ' + u);
  }
});
await ok('ticking a task drops the count by one, or leaves it while the grouped row holds the rest', async () => {
  resetSample();
  const sent = [];
  setWriter(async (name, body) => { sent.push([name, body]); return { ok: true }; });
  const count = async () => M.countOf(await loadBell(bellArgs()));
  as('avery@example.com');
  let n = await count();
  await bellWrite('actions.done', { id: 'tk_a1', done: true });
  assert.equal(await count(), n - 1, 'a task on its own row');
  as('sam@example.com');
  n = await count();
  await bellWrite('actions.done', { id: 'tk_s3', done: true });
  assert.equal(await count(), n, 'two late tasks still fold into one row');
  assert.equal((await loadBell(bellArgs())).needs.find(r => r.items).text, '2 tasks late');
  as('riley@example.com');
  n = await count();
  await bellWrite('actions.done', { id: 'tk_r2', done: true });
  assert.equal(await count(), n, 'the group of two becomes one task row');
  await bellWrite('actions.done', { id: 'tk_r1', done: true });
  assert.equal(await count(), n - 1);
  assert.deepEqual(sent.map(s => s[0]), ['actions.done', 'actions.done', 'actions.done', 'actions.done']);
  setWriter(null);
});
await ok('answering a notice moves it to Done today and the count drops', async () => {
  resetSample();
  setWriter(async () => ({ ok: true }));
  as('avery@example.com');
  const b = await loadBell(bellArgs());
  const r = b.needs.find(x => x.notice && x.notice.kind === 'proposal');
  const a = M.noticeAnswers(r.notice, BRANDS);
  assert.deepEqual(a.map(x => x.label), ['I did it', 'No']);
  assert.deepEqual(a[0].body, { id: 'nt_a_prop', answer: 'did_it' });
  await bellWrite('notices.done', a[0].body);
  const after = await loadBell(bellArgs());
  assert.equal(M.countOf(after), M.countOf(b) - 1);
  assert.ok(after.done.some(x => x.notice && x.notice.id === 'nt_a_prop'));
  assert.deepEqual(M.noticeAnswers({ id: 'x', kind: 'release', state: 'open' }).map(x => x.body), [{ id: 'x', answer: 'send' }, { id: 'x', answer: 'no' }]);
  assert.deepEqual(M.noticeAnswers({ id: 'x', kind: 'alert', state: 'open' })[1].body, { id: 'x', done: true });
  assert.deepEqual(M.noticeAnswers({ id: 'x', kind: 'tell', state: 'done' }), []);
  setWriter(null);
});

await ok('ad suggestion rows: v5 count and grouping, "Suggestions" words by mode, never "calls"', async () => {
  const a = await R.waitingAnswers();
  const v5 = V5.waitingFrom(a, BRANDS).items.filter(i => i.kind === 'calls');
  for (const mode of ['data', 'rules', 'ai']) {
    const v6 = M.waitingFrom(a, BRANDS, { built: BUILT, modeOf: () => mode }).items.filter(i => i.kind === 'calls');
    assert.deepEqual(v6.map(i => [i.act_id, i.n, i.min]), v5.map(i => [i.act_id, i.n, i.min]), mode);
    for (const i of v6) {
      assert.ok(!/\bcalls?\b/i.test([i.text, i.by, i.btn.label].join(' ')), mode + ': ' + i.text + ' / ' + i.btn.label);
      assert.ok(/suggestion/.test(i.text) && /^Suggestions/.test(i.by));
      if (mode === 'data') { assert.equal(i.btn.label, 'See the numbers'); assert.ok(!/sg=/.test(i.btn.href), 'Data only opens no Suggestions panel'); }
      else { assert.equal(i.btn.label, 'Decide ' + i.n + (i.n === 1 ? ' suggestion' : ' suggestions')); assert.ok(i.btn.href.endsWith('?sg=side&sgmode=' + mode)); }
    }
  }
  /* per brand: the brand's own mode wins */
  const mixed = M.waitingFrom(a, BRANDS, { modeOf: id => (id === 'brand_summit_sticks' ? 'rules' : 'data') }).items.filter(i => i.kind === 'calls');
  assert.deepEqual(mixed.map(i => i.btn.label), ['See the numbers', 'Decide 1 suggestion']);
  assert.deepEqual(M.suggestionWords(3, 1, 'rules'), { text: '3 ad suggestions waiting on Yes or No', by: 'Suggestions, 1 test minimum due off', label: 'Decide 3 suggestions' });
});

done('bell');
process.exit(process.exitCode || 0);
