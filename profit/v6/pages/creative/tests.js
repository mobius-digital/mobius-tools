/* Creative > Tests (the new look only; Hiro game plan step 4, then step 8 on 2026-12-10: the shared test card and
   named tests).
   Its question: which tests are running, and is there a winner yet?
   Its job: call a test when one ad wins, say plainly when it is too early, and keep what each test answered.
   A test is found two ways:
     1. by its name: an ad set, ad group or campaign with Test, Testing or A/B in its name;
     2. named by the team in this app (pages/testcard/named.js): any ad set, ad group or campaign, with the question it
        answers and a read day. An app record only, never a write to Meta, Google or TikTok.
   Each test is one shared test card (pages/testcard/card.js): status (Running, Ready to read, Read; ?status=), its ads side
   by side, cells shaded by rank, a trophy on the winner, the call from the shared engine (pages/testcard/verdict.js) by
   "Highlight winners by" (?test_by=: ROAS first, cost per sale, CTR). Sales are Triple Whale's last click credit.
   Before the ad call wait window (every ad 2x the goal cost per sale spent, and 3 days) a test says it is too early.
   Platform chips (All, Meta, Google, TikTok; ?platform=). A platform with no test gets a note saying why and what to do
   next. TikTok tests are read on CTR only (TikTok is read by campaign; its own purchases are never shown as sales).
   The team (never a client or See as client) names a test, sets its read day, marks it read with a one line takeaway. */

import { h } from '../../kit/v7-dom.js';
import { card, stateBox, btn } from '../../kit/v7.js';
import { headSource, headAsOf, SHELF } from '../../heads.js';
import { sampleToday } from '../../data.js';
import { session, can } from '../../session.js';
import { everythingFor, connected } from './all/reads.js';
import { findTests, testTargets, noTestsWhy, platformOf, HOW, BEST_MIN_SALES, CX_TEST_METRICS, CX_TEST_RULES, cxTestMetricOf, testVersions } from './all/model.js';
import { cxStyles, holdFocus, note, howFold, ask, pageFrame, platformChips, adName, money, cents, ratio, pct, count, plural, winText, mark } from './all/view.js';
import { goCreative } from './overview.js';
import { testCard, winnerBy, statusChips, shadeKey, nameSheet, readSheet, removeSheet, STATUS_CHIPS, tcStyles, refocus, teamBtn } from '../testcard/card.js';
import { callVersions, statusOf, statusCounts, waitOf, waitDays, md, WAIT, MIN_LEAD } from '../testcard/verdict.js';
import { loadNamed, byKey, saveNamed, markRead, removeNamed } from '../testcard/named.js';

let FRAME = null;
const param = k => { try { return new URLSearchParams(location.search).get(k); } catch { return null; } };
const setParam = (k, v) => { try { const u = new URL(location.href); v ? u.searchParams.set(k, v) : u.searchParams.delete(k); history.replaceState(history.state, '', u.pathname + u.search + u.hash); } catch {} };
const levelWords = t => platformOf(t.platform).label + ' ' + t.level;

export default {
  title: 'Tests',
  controls: ['range'],
  render(el, ctx) {
    cxStyles(); tcStyles();
    if (FRAME) FRAME.stop();
    if (!ctx.brand) { el.replaceChildren(h('div', { class: 'l7 cx' }, stateBox({ kind: 'empty', title: 'Pick a brand', text: 'Tests shows one brand’s ads. Pick a brand at the top.' }))); return; }
    FRAME = pageFrame(el, { words: 'Finding the tests on every platform', failTitle: 'Tests did not load',
      read: () => Promise.all([everythingFor(ctx), loadNamed(ctx.brand.id)]).then(([d, named]) => ({ ...d, named })), draw: d => draw(ctx, d) });
    FRAME.run(false);
  },
  cleanup() { if (FRAME) FRAME.stop(); FRAME = null; },
};

/** The goal cost per sale the wait window uses: the brand's goal cost per sale, else its goal ROAS turned into a cost
    per sale with this test's own average order (sales / orders). null: no goal, the wait is by days only. */
export function waitGoal({ goalCpa = null, goalRoas = null, t = null } = {}) {
  if (+goalCpa > 0) return { cpa: +goalCpa, from: 'cpa' };
  const aov = t && +t.purchases > 0 && +t.sales > 0 ? +t.sales / +t.purchases : null;
  if (+goalRoas > 0 && aov) return { cpa: aov / +goalRoas, from: 'roas' };
  return { cpa: null, from: null };
}

/** The ads the wait window judges: the two the call compares (the leader and the next), else the two that spent most.
    In a campaign budget set Meta starves some ads on purpose, so a starved ad never holds the test back. */
export function waitAds(t, call) {
  const byKey = new Map(t.rows.map(r => [r.key, r]));
  if (call && call.leader && call.runner && byKey.has(call.leader) && byKey.has(call.runner)) return [byKey.get(call.leader), byKey.get(call.runner)];
  return t.rows.slice().sort((a, b) => (+b.spend || 0) - (+a.spend || 0)).slice(0, 2);
}

/** Every test on the page with its call and status. Exported for tests/tests-card.mjs.
    early: why the verdict is too early (spend in these dates and days). The status chip only uses the days part, so
    the chips do not move when the dates at the top change. */
export function testsWithCalls({ rows = [], tiktokRows = [], named = [], by = 'roas', goalCpa = null, goalRoas = null, today, from = null }) {
  const recs = byKey(named);
  const tests = findTests(rows, tiktokRows, { keys: new Set(recs.keys()) });
  return tests.map(t => {
    const rec = recs.get(t.key) || null;
    const want = cxTestMetricOf(by);
    /* a platform with no sales split is read on CTR, whatever the pick (never a platform's own purchases) */
    const m = !t.credited && want.sales ? cxTestMetricOf('ctr') : want;
    const call = callVersions(testVersions(t), m, CX_TEST_RULES);
    const ads = waitAds(t, call), goal = waitGoal({ goalCpa, goalRoas, t });
    const base = { ads, started: rec && rec.started, from, today };
    const early = waitOf({ ...base, goalCpa: goal.cpa, spendWords: ' in these dates' });
    const earlyDays = waitOf({ ...base, goalCpa: null });
    return { t, rec, m, call, early, goal, days: waitDays(base), status: statusOf({ named: rec, today, call, early: earlyDays }) };
  });
}

function draw(ctx, d) {
  if (d.state === 'error') throw new Error(d.stateNote || 'No platform answered');
  const src = [headSource({ id: 'triple_whale', name: 'Ads on every platform', asOf: d.asOf, error: null, shelf: SHELF.nightly })];
  ctx.setHead({ asOf: headAsOf(src), sources: src });
  const W = winText(d.win);
  const today = sampleToday((ctx.brand && ctx.brand.tz) || 'America/Chicago');
  const named = d.named || { tests: [], error: null };
  const goalCpa = ctx.brand && +ctx.brand.target_cpa > 0 ? +ctx.brand.target_cpa : null;
  const goalRoas = ctx.brand && +ctx.brand.target_roas > 0 ? +ctx.brand.target_roas : null;
  const ids = ['meta', 'google', 'tiktok'].filter(id => d.platforms.some(p => p.id === id) || (connected(ctx.brand, id) && Array.isArray(ctx.brand.connections)));
  const want = param('platform');
  const st = { platform: ids.includes(want) ? want : 'all', by: CX_TEST_METRICS.some(m => m.id === param('test_by')) ? param('test_by') : 'roas',
    status: STATUS_CHIPS.some(x => x.id === param('status')) ? param('status') : 'all' };
  const team = can(session());
  const tools = h('div', { class: 'cx' }), holder = h('div', { class: 'cx' });
  const refresh = async fk => { const r = await loadNamed(ctx.brand.id); named.tests = r.tests; named.error = r.error; paint(); refocus(fk && fk !== 'name-test' ? holder : tools, fk); };
  const paint = () => {
    const back = holdFocus(tools);
    const backH = holdFocus(holder);
    const all = testsWithCalls({ rows: d.rows, tiktokRows: d.tiktokRows, named: named.tests, by: st.by, goalCpa, goalRoas, today, from: d.win && d.win.from });
    const onPlat = st.platform === 'all' ? all : all.filter(x => x.t.platform === st.platform);
    const shown = st.status === 'all' ? onPlat : onPlat.filter(x => x.status.id === st.status);
    tools.replaceChildren(
      platformChips([{ id: 'all', label: 'All', count: all.length }, ...ids.map(id => ({ id, label: platformOf(id).label, count: all.filter(x => x.t.platform === id).length }))], st.platform, id => { st.platform = id; setParam('platform', id === 'all' ? null : id); paint(); }),
      h('div', { class: 'tc-tools' }, statusChips({ counts: statusCounts(onPlat), value: st.status, onPick: id => { st.status = id; setParam('status', id === 'all' ? null : id); paint(); } }),
        h('div', { class: 'tc-tools' }, winnerBy({ metrics: CX_TEST_METRICS, value: st.by, onChange: v => { st.by = v; setParam('test_by', v === 'roas' ? null : v); paint(); } }),
          team ? nameBtn(ctx, d, named, today, refresh) : null)),
      all.length ? shadeKey() : null);
    back();
    const empty = (st.platform === 'all' ? ids : [st.platform]).filter(id => !all.some(x => x.t.platform === id));
    const found = new Set(all.map(x => x.t.key));
    const idle = named.tests.filter(r => !found.has(r.test_key) && r.platform !== 'klaviyo' && (st.platform === 'all' || r.platform === st.platform));
    holder.replaceChildren(
      ...(named.error ? [note('The team’s named tests did not load (' + named.error + '), so only tests found by their name show.')] : []),
      ...shown.map(x => creativeCard(ctx, x, W, today, team, refresh)),
      ...(shown.length ? [] : [card({ title: 'No tests here', win: W, answer: !onPlat.length ? (st.platform === 'all' ? 'No ad set, ad group or campaign is named as a test in ' + W + '.' : 'No ' + platformOf(st.platform).label + ' test in ' + W + '.') : 'No test is ' + STATUS_CHIPS.find(x => x.id === st.status).label.toLowerCase() + ' right now.' })]),
      ...(idle.length ? [idleCard(ctx, idle, W, today, team, refresh)] : []),
      ...empty.map(id => note(platformOf(id).label + ': ' + noTestsWhy(id, { connected: connected(ctx.brand, id) }))),
      note('Landing page tests come later. A page split run as its own ad set shows here like any other test.'));
    backH();
  };
  paint();
  return h('div', { class: 'l7 cx' }, ask('Which tests are running, and is there a winner yet?', ['meta', d.google.rows.length ? 'google' : null, d.model !== 'platform' ? 'tw' : null].filter(Boolean)), tools,
    d.win.forToday ? note('Showing yesterday, ' + d.win.dates + ': ad rows land after the nightly read.') : null, holder,
    ...d.notes.map(n => note(n.text)),
    howFold(['A test is anything named as one (an ad set, ad group or campaign with Test, Testing or A/B in its name), or anything the team named as a test in this app, with the question it answers and a day to read it. Naming a test changes nothing in the ad account.',
      'Meta’s own A/B experiments and Google’s experiments are not read here.',
      'Too early: the two ads the call compares (the leader and the next) each need ' + WAIT.spendX + 'x the goal cost per sale spent' + (goalCpa ? ' (' + money(WAIT.spendX * goalCpa) + ')' : '') + ' in these dates, and the test needs ' + WAIT.days + ' days, the same wait the ad calls use. Not every ad: in a campaign budget set Meta starves some ads on purpose.'
        + (goalCpa ? '' : goalRoas ? ' This brand has a goal ROAS but no goal cost per sale, so the spend line is the test’s own average order divided by the goal ROAS.' : ' This brand has no goal, so the wait is by days only, and an ad still needs ' + BEST_MIN_SALES + ' sales to lead.'),
      'Days count from the oldest ad’s first day, or the start day the team set, whichever is longer. When the platform gives no first day (Google, TikTok), they count from the first day of the dates at the top.',
      'The spend part reads the dates at the top, so a short range can say too early. The status chips only use the days, so they do not move with the dates.',
      'The call compares the top two ads on the measure you pick. An ad leads once it has ' + BEST_MIN_SALES + ' or more sales and the best ROAS (or the lowest cost per sale). It wins when it is at least ' + Math.round(MIN_LEAD * 100) + '% ahead and its sales per click beat the next ad by a gap a two-proportion test says is very unlikely to be chance (about 90%), or every ad has ' + CX_TEST_RULES.minCount + ' sales. On CTR, every ad needs 1,000 impressions and the clicks pass the same test.',
      'Running means it is too early or the read day has not come. Ready to read means the read day came (or there is a winner) and the wait is over. Read means the team wrote down what it showed.',
      'Shading compares the ads of one test: the darker cell is the better one. Cost per sale: the lowest is darkest.',
      ...HOW.common,
      'TikTok tests are read on CTR only: TikTok is read by campaign, and its own purchases are never shown as sales.']));
}

function nameBtn(ctx, d, named, today, refresh) {
  const b = btn('Name a test', { icon: 'plus', onClick: () => {
    const recs = byKey(named.tests);
    const targets = testTargets(d.rows, d.tiktokRows).map(t => ({ key: t.key, label: levelWords(t) + ': ' + t.name,
      note: [t.level !== 'campaign' && t.campaign ? 'in ' + t.campaign : null, plural(t.ads, 'ad'), money(t.spend) + ' spent', recs.has(t.key) ? 'already named' : null].filter(Boolean).join(', '), t }));
    if (!targets.length) { b.disabled = true; b.title = 'No ad spent in these dates, so there is nothing to name.'; return; }
    nameSheet({ title: 'Name a test', targets, today, readOn: undefined,
      onSave: v => { const t = targets.find(x => x.key === v.key).t; return saveNamed({ act: ctx.brand.id, test_key: t.key, platform: t.platform, level: t.level, object_name: t.name, question: v.question, read_on: v.read_on }); },
      onDone: () => refresh('name-test') });
  } });
  b.dataset.fk = 'name-test';
  return b;
}

function teamActions(ctx, { key, platform, level, name, rec }, today, refresh) {
  const act = ctx.brand.id;
  return [
    teamBtn(rec ? 'Edit question or read day' : 'Name this test', 'edit', 'edit:' + key, () => nameSheet({ title: rec ? 'Edit the test' : 'Name this test',
      fixed: { key, label: platformOf(platform).label + ' ' + level + ': ' + name }, question: rec && rec.question, readOn: rec ? rec.read_on : undefined, today,
      onSave: v => saveNamed({ act, test_key: key, platform, level, object_name: name, question: v.question, read_on: v.read_on }),
      onRemove: rec ? () => removeNamed({ act, id: rec.id }) : null, onDone: () => refresh('edit:' + key) })),
    rec ? teamBtn(rec.read_at ? 'Edit what we learned' : 'Mark read', 'check', 'read:' + key, () => readSheet({ title: 'Mark read: ' + name, takeaway: rec.takeaway,
      onSave: tk => markRead({ act, id: rec.id, takeaway: tk }), onUnread: rec.read_at ? () => markRead({ act, id: rec.id, unread: true }) : null, onDone: () => refresh('read:' + key) })) : null,
  ].filter(Boolean);
}

function creativeCard(ctx, { t, rec, m, call, early, goal, days, status }, W, today, team, refresh) {
  const where = levelWords(t) + (t.campaign && t.campaign !== t.name ? ', in ' + t.campaign : '');
  const lw = W ? W.charAt(0).toLowerCase() + W.slice(1) : '';
  const dates = (rec && rec.started ? 'started ' + md(rec.started) + ', ' : '') + 'numbers for ' + (/^[a-z]/.test(lw) ? lw : W);
  /* before the wait window ends the card says too early, whatever the numbers say; the current leader rides along */
  const shown = !early ? call : { state: 'early', winner: null, leader: null, lead: 0, why: early + (call.state !== 'early' && call.leader ? ' For now, ' + call.why.replace(/ won on /, ' is ahead on ').replace(/, but the gap could still be chance.*$/, '.') : '') };
  return testCard({
    key: t.key, title: t.name, unit: 'ad', where, dates, mark: mark(t.platform),
    question: rec && rec.question ? rec.question : 'Which ad sells best in this ' + t.level + '?',
    status, call: shown,
    versions: testVersions(t), metric: m.id, takeaway: rec && rec.takeaway,
    nameCell: r => adName(r),
    onRow: r => goCreative(ctx, 'what-works', r.platform === 'meta' ? { ad: r.id } : { platform: r.platform }),
    cols: [
      { key: 'spend', label: 'Spend', shade: false, fmt: v => money(v) },
      { key: 'purchases', label: 'Sales', drop: true, fmt: v => (v == null ? null : count(v)) },
      { key: 'revenue', label: 'Revenue', keep: true, fmt: (v, r) => (v == null ? h('span', { class: 'cx-q' }, r.lead ? 'Lead ad' : 'Not credited') : money(v)) },
      { key: 'roas', label: 'ROAS', fmt: v => (v == null ? '' : ratio(v)) },
      { key: 'cpa', label: 'Cost per sale', lower: true, drop: true, fmt: v => (v == null ? '' : v === Infinity ? h('span', { class: 'cx-q' }, 'No sales') : cents(v)) },
      { key: 'ctr', label: 'CTR', drop: true, fmt: v => (v == null ? '' : pct(v, 2)) },
    ],
    notes: [!t.credited ? note('Sales are not split for ' + platformOf(t.platform).label + ', so this test is read on CTR and clicks. The ad with the higher CTR earns the next round of spend, not a final call.') : null],
    details: [
      plural(t.rows.length, 'ad') + ', ' + money(t.spend) + ' spent' + (t.sales != null ? ', ' + money(t.sales) + ' in sales at ' + ratio(t.roas) + ' ROAS' : '') + ', ' + (/^[A-Z][a-z]/.test(W) ? W.charAt(0).toLowerCase() + W.slice(1) : 'in ' + W) + '.',
      rec ? 'Named by ' + ((team && rec.created_by) || 'our team') + (rec.started ? ', started ' + md(rec.started) : '') + '.' : 'Found by its name. ' + (team ? 'Name it to write the question it answers and when to read it.' : ''),
      rec && rec.read_on ? 'Read day: ' + md(rec.read_on) + '.' : null,
      rec && rec.read_at ? 'Marked read on ' + md(String(rec.read_at).slice(0, 10)) + (team && rec.read_by ? ' by ' + rec.read_by : '') + '.' : null,
      early ? 'Wait: ' + early : goal.cpa ? 'Past the wait: the two ads the call compares each have ' + money(WAIT.spendX * goal.cpa) + ' spent in these dates' + (goal.from === 'roas' ? ' (2x the average order over the goal ROAS)' : '') + ', and the test has ' + WAIT.days + ' days.' : 'Past the wait by days' + (days != null ? ' (' + plural(days, 'day') + ')' : '') + '. This brand has no goal, so there is no spend line.',
      m.id !== cxTestMetricOf(param('test_by')).id && m.id === 'ctr' ? 'Called on CTR: this platform has no sales split.' : null,
    ],
    actions: team ? teamActions(ctx, { key: t.key, platform: t.platform, level: t.level, name: t.name, rec }, today, refresh) : [],
  });
}

/* named tests with no ad that spent in these dates: what they asked and, once read, what they showed */
function idleCard(ctx, list, W, today, team, refresh) {
  const c = card({ title: 'Named tests not found in these dates', win: W, answer: plural(list.length, 'named test') + ' had no ad spend in ' + W + '. Pick other dates at the top to see their ads.' });
  const ul = h('ul', { class: 'cx-list' });
  for (const r of list) {
    const status = statusOf({ named: r, today });
    ul.append(h('li', { class: 'cx-li' },
      h('span', { class: 'cx-ad' }, h('span', { class: 'cx-ad-m', 'aria-hidden': 'true' }, mark(r.platform)), h('span', { class: 'cx-ad-t' }, h('span', { class: 'cx-ad-n' }, r.object_name || r.test_key), h('small', null, platformOf(r.platform).label + ' ' + (r.level || 'test')))),
      h('span', { class: 'tc-st ' + status.id }, status.words),
      h('p', null, (r.question || '') + (r.takeaway ? ' What we learned: ' + r.takeaway : status.line ? ' ' + status.line : '')),
      h('p', { class: 'cx-q' }, 'Not found in these dates. It may have been renamed or removed.'),
      team ? h('div', { class: 'tc-acts' }, ...teamActions(ctx, { key: r.test_key, platform: r.platform, level: r.level || 'campaign', name: r.object_name || r.test_key, rec: r }, today, refresh),
        teamBtn('Stop tracking', 'close', 'stop:' + r.test_key, () => removeSheet({ title: 'Stop tracking: ' + (r.object_name || 'this test'), onRemove: () => removeNamed({ act: ctx.brand.id, id: r.id }), onDone: () => refresh('name-test') }))) : null));
  }
  c.append(ul);
  return c;
}
