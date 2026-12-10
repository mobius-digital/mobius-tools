/* Creative > Tests (the new look only; Hiro game plan step 4, 2026-12-10; Hiro's A/B Tests page: winners marked,
   cells shaded).
   Its question: which tests are running, and is there a winner yet?
   Its job: call a test when one ad leads, and name the next test so it shows here.
   The app has no test object of its own, and Meta's own A/B experiments and Google's experiments are not read. What it
   does know is the names: an ad set, ad group or campaign named as a test (Test, Testing, A/B). Each one is a
   card: its ads side by side, cells shaded by rank, the leader marked once it has 3 sales and the best ROAS.
     Platform chips (All, Meta, Google, TikTok; ?platform=). A platform with no test gets a note saying why and what to
     do next. TikTok tests are read on spend and clicks only (TikTok is read by campaign; its own purchases are never
     shown as sales). Read only. */

import { h } from '../../kit/v7-dom.js';
import { card, stateChip, stateBox } from '../../kit/v7.js';
import { headSource, headAsOf, SHELF } from '../../heads.js';
import { everythingFor, connected } from './all/reads.js';
import { findTests, noTestsWhy, platformOf, HOW, BEST_MIN_SALES } from './all/model.js';
import { cxStyles, holdFocus, note, howFold, adsTable, ask, pageFrame, platformChips, money, ratio, plural, winText, mark } from './all/view.js';
import { goCreative } from './overview.js';

let FRAME = null;
const param = k => { try { return new URLSearchParams(location.search).get(k); } catch { return null; } };
const setParam = (k, v) => { try { const u = new URL(location.href); v ? u.searchParams.set(k, v) : u.searchParams.delete(k); history.replaceState(history.state, '', u.pathname + u.search + u.hash); } catch {} };

export default {
  title: 'Tests',
  controls: ['range'],
  render(el, ctx) {
    cxStyles();
    if (FRAME) FRAME.stop();
    if (!ctx.brand) { el.replaceChildren(h('div', { class: 'l7 cx' }, stateBox({ kind: 'empty', title: 'Pick a brand', text: 'Tests shows one brand’s ads. Pick a brand at the top.' }))); return; }
    FRAME = pageFrame(el, { words: 'Finding the tests on every platform', failTitle: 'Tests did not load', read: () => everythingFor(ctx), draw: d => draw(ctx, d) });
    FRAME.run(false);
  },
  cleanup() { if (FRAME) FRAME.stop(); FRAME = null; },
};

function draw(ctx, d) {
  if (d.state === 'error') throw new Error(d.stateNote || 'No platform answered');
  const src = [headSource({ id: 'triple_whale', name: 'Ads on every platform', asOf: d.asOf, error: null, shelf: SHELF.nightly })];
  ctx.setHead({ asOf: headAsOf(src), sources: src });
  const W = winText(d.win);
  const tests = findTests(d.rows, d.tiktokRows);
  /* the chips: every ad platform the brand has (spent or connected), so a platform with no test can say why */
  const ids = ['meta', 'google', 'tiktok'].filter(id => d.platforms.some(p => p.id === id) || (connected(ctx.brand, id) && Array.isArray(ctx.brand.connections)));
  const want = param('platform');
  const st = { platform: ids.includes(want) ? want : 'all' };
  const chips = h('div'), holder = h('div', { class: 'cx' });
  const paint = () => {
    const back = holdFocus(chips);
    chips.replaceChildren(platformChips([{ id: 'all', label: 'All', count: tests.length }, ...ids.map(id => ({ id, label: platformOf(id).label, count: tests.filter(t => t.platform === id).length }))], st.platform, id => { st.platform = id; setParam('platform', id === 'all' ? null : id); paint(); }));
    back();
    const shown = st.platform === 'all' ? tests : tests.filter(t => t.platform === st.platform);
    const empty = (st.platform === 'all' ? ids : [st.platform]).filter(id => !tests.some(t => t.platform === id));
    holder.replaceChildren(...shown.map(t => testCard(ctx, t, W)),
      ...(shown.length ? [] : [card({ title: 'No tests running', win: W, answer: st.platform === 'all' ? 'No ad set, ad group or campaign is named as a test in ' + W + '.' : 'No ' + platformOf(st.platform).label + ' test in ' + W + '.' })]),
      ...empty.map(id => note(platformOf(id).label + ': ' + noTestsWhy(id, { connected: connected(ctx.brand, id) }))));
  };
  paint();
  return h('div', { class: 'l7 cx' }, ask('Which tests are running, and is there a winner yet?', ['meta', d.google.rows.length ? 'google' : null, d.model !== 'platform' ? 'tw' : null].filter(Boolean)), chips,
    d.win.forToday ? note('Showing yesterday, ' + d.win.dates + ': ad rows land after the nightly read.') : null, holder,
    ...d.notes.map(n => note(n.text)),
    howFold(['A test is anything named as one: an ad set, ad group or campaign with Test, Testing or A/B in its name. There is no test object of its own yet.',
      'Meta’s own A/B experiments and Google’s experiments are not read here.',
      'An ad leads a test once it has ' + BEST_MIN_SALES + ' or more sales and the best ROAS of the test. Until then the test is too early to call.',
      ...HOW.common,
      'TikTok tests are read on spend, CTR and clicks only: TikTok is read by campaign, and its own purchases are never shown as sales.']));
}

function testCard(ctx, t, W) {
  const head = h('span', { class: 'cx-ad' }, h('span', { class: 'cx-ad-m', 'aria-hidden': 'true' }, mark(t.platform)),
    h('span', { class: 'cx-ad-t' }, h('span', { class: 'cx-ad-n' }, t.name), h('small', null, platformOf(t.platform).label + ' ' + t.level + (t.campaign && t.campaign !== t.name ? ', in ' + t.campaign : ''))));
  const c = card({ title: head, win: W, answer: t.verdict });
  const facts = h('div', { class: 'cx-test-h' }, stateChip(t.winner ? 'good' : null, t.winner ? 'Has a leader' : 'Too early'), h('span', { class: 'cx-q' }, plural(t.rows.length, 'ad') + ', ' + money(t.spend) + ' spent' + (t.sales != null ? ', ' + money(t.sales) + ' in sales at ' + ratio(t.roas) + ' ROAS' : '')));
  c.append(facts, adsTable(t.rows, { caption: t.name, winner: t.winner ? t.winner.key : null, onRow: r => goCreative(ctx, 'what-works', r.platform === 'meta' ? { ad: r.id } : { platform: r.platform }) }));
  if (!t.credited) c.append(note('Sales are not split for ' + platformOf(t.platform).label + ', so this test is read on CTR and clicks. The ad with the higher CTR earns the next round of spend, not a final call.'));
  return c;
}
