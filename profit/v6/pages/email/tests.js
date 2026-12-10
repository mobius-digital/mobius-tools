/* Email / SMS > Tests (the new look only, 2026-12-10).
   Its question: which version of a send won?
   Its job: carry the winning subject, picture or time into the next send, and not call a test that is too early. Read
   only: tests are set up in Klaviyo.
     1. Campaign tests: every campaign with two or more versions in Klaviyo's last 90 days, newest first. Each test shows
        its versions side by side (recipients, open rate, click rate, orders, sales, sales per recipient), cells shaded
        within the test, and the call: the winner by the chosen measure (?test_by=, sales per recipient first), else "Leading, not
        sure yet" or "Too early to call", with why.
     2. Flow tests: a note on what is not read yet.
     3. How it's calculated.
   Reads: more/reads.js testsRead (Klaviyo what=campaigns, then what=campaign_tests). The date picker does not apply. */

import { h, ic } from '../../kit/v7-dom.js';
import { card, table7, select7 } from '../../kit/v7.js';
import { holdFocus, howFold, ask, shade } from '../creative/all/view.js';
import { rankShade } from '../creative/all/model.js';
import { param, setParam } from '../customers/life/view.js';
import { MENU_LABEL } from './v7.js';
import { isV7 } from '../../look.js';
import { FLOWS_ATTR } from './model.js';
import { testsRead } from './more/reads.js';
import { emFrame, note } from './more/view.js';
import { testsOf, callTest, testsState, TEST_METRICS, testMetricOf, HOW, money, cents, count, pct, plural, md } from './more/model.js';
import { APP_NAME } from '../../config.js';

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
      read: fresh => testsRead(ctx, { fresh }), draw: d => draw(ctx, d) });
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
  const st = { by: TEST_METRICS.some(m => m.id === param('test_by')) ? param('test_by') : 'spr' };
  const page = h('div', { class: 'l7 cx em8' }, ask('Which version of a send won?', ['klaviyo']));
  const holder = h('div', { class: 'cx em8' });
  const paint = () => { const back = holdFocus(holder); holder.replaceChildren(campaignCard(d, S, st, paint)); back(); };
  paint();
  const flows = card({ title: 'Flow tests', win: KL90 });
  flows.append(note('Flow splits are not read yet. Each flow\u2019s messages and their results are on the Flows tab.'));
  page.append(holder, flows, howFold([...HOW.tests, HOW.common[0]]));
  return page;
}

function campaignCard(d, S, st, paint) {
  const c = card({ title: 'Campaign tests', win: KL90 });
  if (S.state !== 'ok') { c.append(note(S.state === 'refused' || S.state === 'busy' ? unreadWords(S) : 'The test read did not load: ' + S.why + '. Try again in about a minute.')); return c; }
  const tests = testsOf(d.tests.data, d.rows);
  if (!tests.length) { c.append(note('No campaign in ' + KL90 + ' ran an A/B test. Set one up in Klaviyo when you build a campaign, and it shows here once it sends.')); return c; }
  const m = testMetricOf(st.by);
  const calls = tests.map(t => ({ t, call: callTest(t, st.by) }));
  const won = calls.filter(x => x.call.state === 'winner').length, lead = calls.filter(x => x.call.state === 'leading').length;
  c.append(h('p', { class: 'l7-ans' }, plural(tests.length, 'test') + ' in ' + KL90 + ': ' + won + ' with a winner on ' + m.label.toLowerCase() + ', ' + lead + ' leading but not sure yet, ' + (tests.length - won - lead) + ' too early to call.'));
  const pick = select7({ value: st.by, label: 'Winner by', options: TEST_METRICS.map(x => ({ value: x.id, label: 'Winner by: ' + x.label })), onChange: v => { st.by = v; setParam('test_by', v === 'spr' ? null : v); paint(); } });
  const pe = pick.el || pick;
  pe.dataset.fk = 'winner-by';
  c.append(h('div', { class: 'cx-tools' }, pe), h('div', { class: 'cx-key', 'aria-hidden': 'true' }, 'Shade:', h('i', { class: 's1' }), 'worse', h('i', { class: 's4' }), 'better, within each test'));
  for (const { t, call } of calls) c.append(testBlock(t, call, m));
  return c;
}

function testBlock(t, call, m) {
  const vs = t.variants;
  const s = Object.fromEntries(['recipients', 'open', 'click', 'order', 'orders', 'sales', 'spr'].map(k => [k, rankShade(vs, k)]));
  const sh = (k, txt, v) => shade(txt, s[k].get(v.key));
  return h('section', { class: 'em8-test', 'aria-label': 'Test: ' + t.name },
    h('div', { class: 'em8-test-h' }, h('h3', null, t.subject || t.name), h('span', null, [t.subject && t.subject !== t.name ? t.name : null, t.sent ? 'Sent ' + md(t.sent) : null, plural(vs.length, 'version')].filter(Boolean).join(', '))),
    h('p', { class: 'em8-test-w' }, call.state === 'winner' ? h('span', { class: 'em8-call' }, ic('flame'), call.why)
      : call.state === 'leading' ? h('span', { class: 'em8-call early' }, ic('info'), 'Leading, not sure yet. ' + call.why)
      : h('span', { class: 'em8-call early' }, ic('info'), 'Too early to call. ' + call.why)),
    table7({ caption: 'Versions of ' + (t.subject || t.name), rows: vs, sortKey: null, cols: [
      { key: 'name', label: 'Version', sort: false, fmt: (v, r) => { const n = h('span', { class: 'em8-subj' }, h('b', null, v)); if (call.winner === r.key) n.append(h('span', { class: 'em8-win' }, ic('flame'), 'Winner')); return n; }, title: r => r.name },
      { key: 'recipients', label: 'Recipients', num: true, sort: false, drop: true, fmt: (v, r) => count(v) },
      { key: 'open', label: 'Open rate', num: true, sort: false, keep: m.id === 'open', drop: m.id !== 'open', fmt: (v, r) => (v == null ? h('span', { class: 'cx-q' }, 'Text') : sh('open', pct(v), r)) },
      { key: 'click', label: 'Click rate', num: true, sort: false, keep: m.id === 'click', drop: m.id !== 'click', fmt: (v, r) => sh('click', pct(v), r) },
      { key: 'order', label: 'Order rate', num: true, sort: false, keep: m.id === 'order', drop: m.id !== 'order', fmt: (v, r) => sh('order', pct(v), r) },
      { key: 'orders', label: 'Orders', num: true, sort: false, drop: true, fmt: (v, r) => sh('orders', count(v), r) },
      { key: 'sales', label: 'Sales', num: true, sort: false, keep: true, fmt: (v, r) => sh('sales', money(v), r) },
      { key: 'spr', label: 'Sales per recipient', num: true, sort: false, keep: m.id === 'spr', fmt: (v, r) => sh('spr', cents(v), r) },
    ] }));
}
