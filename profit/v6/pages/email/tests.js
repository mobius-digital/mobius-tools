/* Email / SMS > Tests (the new look only, 2026-12-10; the shared test card since step 8 of the game plan).
   Its question: which version of a send won?
   Its job: carry the winning subject, picture or time into the next send, and not call a test that is too early. The
   tests themselves are set up in Klaviyo; the team can write the question a test answers, a read day, and what it
   showed (pages/testcard/named.js, an app record only).
     1. Campaign tests: every campaign with two or more versions in Klaviyo's last 90 days, newest first, each on the
        shared test card (pages/testcard/card.js): its status (Running, Ready to read, Read; ?status=), its versions side by
        side (recipients, open rate, click rate, order rate, orders, sales, sales per recipient), cells shaded within the
        test, a trophy on the winner, and the call by the chosen measure ("Highlight winners by", ?test_by=, sales per
        recipient first) from the shared engine (pages/testcard/verdict.js): the winner, else "Leading, not sure yet" or
        "Too early to call", with why.
     2. Flow tests: a note on what is not read yet. Landing page tests: a note, they come later.
     3. How it's calculated.
   Reads: more/reads.js testsRead (Klaviyo what=campaigns, then what=campaign_tests) and the named tests. The date picker
   does not apply. */

import { h } from '../../kit/v7-dom.js';
import { card } from '../../kit/v7.js';
import { holdFocus, howFold, ask } from '../creative/all/view.js';
import { param, setParam } from '../customers/life/view.js';
import { MENU_LABEL } from './v7.js';
import { isV7 } from '../../look.js';
import { FLOWS_ATTR } from './model.js';
import { testsRead } from './more/reads.js';
import { emFrame, note } from './more/view.js';
import { testsOf, callTest, testsState, TEST_METRICS, testMetricOf, HOW, money, cents, count, pct, plural, md } from './more/model.js';
import { APP_NAME } from '../../config.js';
import { session, can } from '../../session.js';
import { testCard, winnerBy, statusChips, shadeKey, nameSheet, readSheet, STATUS_CHIPS, refocus, teamBtn } from '../testcard/card.js';
import { statusOf, statusCounts } from '../testcard/verdict.js';
import { loadNamed, byKey, saveNamed, markRead, removeNamed } from '../testcard/named.js';

let FRAME = null;
const KL90 = 'Klaviyo’s last 90 days';

export default {
  title: () => MENU_LABEL,
  controls: [],
  attrLine: FLOWS_ATTR,
  render(el, ctx) {
    if (FRAME) FRAME.stop();
    /* the old look has no Tests tab: a saved link opens its Overview */
    if (!isV7()) { try { location.replace(String(location.hash).replace('/email/tests', '/email/overview')); } catch {} return; }
    FRAME = emFrame(el, ctx, { words: 'Reading test versions from Klaviyo', failTitle: 'Tests did not load', what: 'Tests',
      read: fresh => Promise.all([testsRead(ctx, { fresh }), loadNamed(ctx.brand && ctx.brand.id)]).then(([d, named]) => ({ ...d, named })), draw: d => draw(ctx, d) });
  },
  cleanup() { if (FRAME) FRAME.stop(); FRAME = null; },
};

/** What the page says when Klaviyo did not give test versions: refused (Klaviyo would not split results by version,
    kept an hour) or busy (the read failed just now, nothing kept). */
export function unreadWords(S) {
  return S.state === 'busy'
    ? 'Klaviyo was busy and did not return the test versions. Try again in about a minute.'
    : 'Klaviyo did not return results split by test version for this brand, so tests cannot be shown yet. ' + APP_NAME + ' asks again within the hour. Each campaign\u2019s own results are on the Campaigns tab.';
}

function draw(ctx, d) {
  const S = testsState(d.tests.data, d.tests.error);
  const st = { by: TEST_METRICS.some(m => m.id === param('test_by')) ? param('test_by') : 'spr', status: STATUS_CHIPS.some(x => x.id === param('status')) ? param('status') : 'all' };
  const page = h('div', { class: 'l7 cx em8' }, ask('Which version of a send won?', ['klaviyo']));
  const holder = h('div', { class: 'cx em8' });
  const named = d.named || { tests: [], error: null };
  const paint = () => { const back = holdFocus(holder); holder.replaceChildren(campaignCard(ctx, d, S, st, paint, named)); back(); };
  paint();
  const flows = card({ title: 'Flow tests', win: KL90, own: true, sub: 'Flows that send two versions to see which works better, like a welcome series with two openings.' });
  flows.append(note('Flow splits are not read yet. Each flow\u2019s messages and their results are on the Flows tab.'));
  page.append(holder, flows, note('Landing page tests come later. For now, a page test shows here only when it runs as a Klaviyo A/B test.'), howFold([...HOW.tests, ...TEST_HOW_NAMED, HOW.common[0]]));
  return page;
}

/* the team's naming and reading lines in the fold (clients see them too: they say what the status means) */
const TEST_HOW_NAMED = [
  'Running means Klaviyo may still be testing (sent today) or the read day has not come. Ready to read means the team asked for a read and the results are in. Over means the send is done and nobody asked for a read, or it was too small to call. Read means the team wrote down what it showed.',
  'Sales per recipient wins only when it is at least 10% ahead, and the order rate passes the test or every version has 30 orders. The call compares the top two versions.',
  'A question, read day and takeaway are kept in ' + APP_NAME + ' only. They change nothing in Klaviyo.',
];

function campaignCard(ctx, d, S, st, paint, named) {
  const c = card({ title: 'Campaign tests', win: KL90, own: true, sub: 'Campaigns sent as an A/B test, each version side by side and the winner called when it is clear.' });
  if (S.state !== 'ok') { c.append(note(S.state === 'refused' || S.state === 'busy' ? unreadWords(S) : 'The test read did not load: ' + S.why + '. Try again in about a minute.')); return c; }
  const tests = testsOf(d.tests.data, d.rows);
  if (!tests.length) { c.append(note('No campaign in ' + KL90 + ' ran an A/B test. Set one up in Klaviyo when you build a campaign, and it shows here once it sends.')); return c; }
  const m = testMetricOf(st.by);
  const recs = byKey(named.tests);
  const calls = tests.map(t => {
    const call = callTest(t, st.by), rec = recs.get('klaviyo:' + t.id) || null;
    /* an email test that sent is over: Over (quiet) when nobody named it or it was too small to call, never the ember
       Ready to read beside Too early to call */
    return { t, call, rec, status: statusOf({ named: rec, today: d.today, call, early: call.state === 'early' ? call.why : null, done: !!t.sent && t.sent < d.today }) };
  });
  const won = calls.filter(x => x.call.state === 'winner').length, lead = calls.filter(x => x.call.state === 'leading').length;
  c.append(h('p', { class: 'l7-ans' }, plural(tests.length, 'test') + ' in ' + KL90 + ': ' + won + ' with a winner on ' + m.label.toLowerCase() + ', ' + lead + ' leading but not sure yet, ' + (tests.length - won - lead) + ' too early to call.'));
  const by = winnerBy({ metrics: TEST_METRICS, value: st.by, onChange: v => { st.by = v; setParam('test_by', v === 'spr' ? null : v); paint(); } });
  const chips = statusChips({ counts: statusCounts(calls), value: st.status, onPick: id => { st.status = id; setParam('status', id === 'all' ? null : id); paint(); } });
  c.append(h('div', { class: 'cx-tools' }, chips, by), h('div', { class: 'cx-tools' }, shadeKey()));
  if (named.error) c.append(note('The team\u2019s questions and read days did not load (' + named.error + '), so each test shows Klaviyo\u2019s results only.'));
  const shown = st.status === 'all' ? calls : calls.filter(x => x.status.id === st.status);
  if (!shown.length) c.append(note('No test is ' + STATUS_CHIPS.find(x => x.id === st.status).label.toLowerCase() + ' right now.'));
  const team = can(session());
  for (const x of shown) c.append(testBlock(ctx, d, x, m, team, paint, named));
  return c;
}

function testBlock(ctx, d, { t, call, rec, status }, m, team, paint, named) {
  const act = ctx.brand.id, key = 'klaviyo:' + t.id;
  const refresh = async fk => { const r = await loadNamed(act); named.tests = r.tests; named.error = r.error; paint(); refocus(document.querySelector('.em8'), fk); };
  const title = t.subject || t.name;
  const actions = !team ? [] : [
    teamBtn(rec ? 'Edit question or read day' : 'Name this test', 'edit', 'edit:' + key, () => nameSheet({ title: rec ? 'Edit the test' : 'Name this test', fixed: { key, label: 'Email campaign: ' + t.name }, question: rec && rec.question, readOn: rec ? rec.read_on : null, today: d.today,
      onSave: v => saveNamed({ act, test_key: key, platform: 'klaviyo', level: 'campaign', object_name: t.name, question: v.question, read_on: v.read_on }),
      onRemove: rec ? () => removeNamed({ act, id: rec.id }) : null, onDone: () => refresh('edit:' + key) })),
    rec ? teamBtn(rec.read_at ? 'Edit what we learned' : 'Mark read', 'check', 'read:' + key, () => readSheet({ title: 'Mark read: ' + title, takeaway: rec.takeaway,
      onSave: tk => markRead({ act, id: rec.id, takeaway: tk }), onUnread: rec.read_at ? () => markRead({ act, id: rec.id, unread: true }) : null, onDone: () => refresh('read:' + key) })) : null,
  ].filter(Boolean);
  return testCard({
    key, title, unit: 'version', where: [t.subject && t.subject !== t.name ? t.name : null, t.channel === 'sms' ? 'Text' : 'Email', plural(t.variants.length, 'version')].filter(Boolean).join(', '),
    dates: t.sent ? 'Sent ' + md(t.sent) : null, mark: null,
    question: rec && rec.question ? rec.question : 'Which version of this send made the most?',
    status, call, versions: t.variants, metric: m.id, takeaway: rec && rec.takeaway,
    cols: [
      { key: 'recipients', label: 'Recipients', drop: true, shade: false, fmt: v => count(v) },
      { key: 'open', label: 'Open rate', drop: true, fmt: v => (v == null ? h('span', { class: 'cx-q' }, 'Text') : pct(v)) },
      { key: 'click', label: 'Click rate', drop: true, fmt: v => pct(v) },
      { key: 'order', label: 'Order rate', drop: true, fmt: v => pct(v) },
      { key: 'orders', label: 'Orders', drop: true, fmt: v => count(v) },
      { key: 'sales', label: 'Sales', keep: true, fmt: v => money(v) },
      { key: 'spr', label: 'Sales per recipient', fmt: v => cents(v) },
    ],
    details: [
      rec && rec.question ? null : team ? 'No question yet. Name this test to say what it answers and when to read it.' : null,
      rec && rec.read_on ? 'Read day: ' + md(rec.read_on) + '.' : null,
      rec && rec.read_at ? 'Marked read on ' + md(String(rec.read_at).slice(0, 10)) + (team && rec.read_by ? ' by ' + rec.read_by : '') + '.' : null,
      'Klaviyo sends each version to a slice of the list, then the winner to the rest, so the version sent to the rest has bigger numbers.',
    ],
    actions,
  });
}
