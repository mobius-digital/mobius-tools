/* Creative > Overview (the new look only; Hiro game plan step 4, 2026-12-10). The tab Creative opens on.
   Its question: what sold on each platform in these dates, and which ads need a new version?
   Its job: see the answer in one screen, then open the tab that acts on it (What works, Wearing out, Tests).
     1. One row of tiles: ad spend, sales from ads (Triple Whale), ROAS, ads that spent; each with a change pill and
        "vs $X the period before".
     2. Spend and sales by platform (wide): a row per platform, cells shaded by rank, a row opens What works on it.
     3. Paired: the highest ROAS ads across platforms (3+ sales; links to Best ads) and what is wearing out (Meta's refresh rule).
     4. Paired: active tests (found by name) and new ads by week (its own 12 week window, whatever the dates on top).
     5. How it's calculated.
   Reads: all/reads.js everythingFor (GET only). Read only: no write door here; the acts live on What works. */

import { h, ic } from '../../kit/v7-dom.js';
import { card, tile, table7, barChart, withTable, btn, nameCell, stateBox } from '../../kit/v7.js';
import { headSource, headAsOf, SHELF } from '../../heads.js';
import { everythingFor, connected } from './all/reads.js';
import { watchFor } from './ww/reads.js';
import { weekColumns } from './ww/model.js';
import { WATCH_MIN } from './ww/watch.js';
import { rankShade, bestAcross, findTests, wearList, wearSentence, HOW, WHY, platformOf, can } from './all/model.js';
import { cxStyles, isClient, whyCell, watchDates, note, vsPill, pillCell, howFold, adName, shade, ask, pageFrame, money, cents, ratio, count, pct, plural, md, winText, mark } from './all/view.js';

let FRAME = null;

export function goCreative(ctx, tab, params = {}, part = null) {
  try {
    const u = new URL(location.href);
    for (const k of ['platform', 'show', 'ad', 'by', 'group']) u.searchParams.delete(k);
    for (const [k, v] of Object.entries(params)) if (v != null) u.searchParams.set(k, v);
    history.replaceState(history.state, '', u.pathname + u.search + u.hash);
    const r = ctx.route || {};
    /* already on All ads (a part of it links to an ad): open it in place, the address would not change */
    if (ctx.inStack && tab === 'what-works' && r.tab === 'what-works' && params.ad) {
      const top = document.getElementById('part-ads');
      if (top) top.scrollIntoView({ block: 'start' });
      window.dispatchEvent(new CustomEvent('lx:open-ad', { detail: String(params.ad) }));
      return;
    }
    /* part: a section of a merged tab (pages/stack.js), e.g. All ads' Fatigued ads */
    location.hash = '#/' + [r.view || 'brand', r.brand || 'all', 'creative', tab].map(encodeURIComponent).join('/') + (part ? '?part=' + encodeURIComponent(part) : '');
  } catch {}
}

export default {
  title: 'Creative',
  /* Triple Whale only and always against the period before: no attribution picker and no compare switch here */
  controls: ['range'],
  render(el, ctx) {
    cxStyles();
    if (FRAME) FRAME.stop();
    if (!ctx.brand) { el.replaceChildren(h('div', { class: 'l7 cx' }, stateBox({ kind: 'empty', title: 'Pick a brand', text: 'Creative shows one brand’s ads. Pick a brand at the top.' }))); return; }
    FRAME = pageFrame(el, { words: 'Reading ads on every platform', failTitle: 'Creative did not load', read: () => everythingFor(ctx), draw: (d, live) => draw(ctx, d, live) });
    FRAME.run(false);
  },
  cleanup() { if (FRAME) FRAME.stop(); FRAME = null; },
};

function draw(ctx, d, live) {
  if (d.state === 'error') throw new Error(d.stateNote || 'No platform answered');
  const src = [headSource({ id: 'triple_whale', name: 'Ads on every platform', asOf: d.asOf, error: null, shelf: SHELF.nightly })];
  ctx.setHead({ asOf: headAsOf(src), sources: src });
  const W = winText(d.win), T = d.total;
  const plats = d.platforms;
  const srcs = [...plats.map(p => (['meta', 'google', 'tiktok', 'amazon'].includes(p.id) ? p.id : null)).filter(Boolean), d.model !== 'platform' ? 'tw' : null].filter(Boolean);
  const yday = d.win.forToday ? note('Showing yesterday, ' + d.win.dates + ': ad rows land after the nightly read, so today has none yet.') : null;

  /* 1. tiles */
  const nMeta = d.meta.rows.length, nGoogle = d.google.rows.filter(r => r.kind !== 'Performance Max').length, nGroups = d.google.rows.length - nGoogle;
  const tw = d.model !== 'platform';
  const tiles = h('div', { class: 'l7-krow', role: 'group', 'aria-label': 'Creative for ' + W },
    tile({ label: 'Ad spend', value: T.spend, fmt: money, sub: vsPill(T.spend, T.prevSpend, money, { neutral: true }) }),
    tile({ label: 'Sales from ads', value: T.sales, fmt: money, src: tw ? 'tw' : null, sub: tw ? h('div', null, vsPill(T.sales, T.prevSales, money), h('div', { class: 'l7-wn cx-tsub' }, 'One order can count on two platforms, as in Triple Whale.')) : h('div', { class: 'l7-wn' }, 'Needs Triple Whale, not connected') }),
    tile({ label: 'ROAS', value: T.roas, fmt: ratio, sub: vsPill(T.roas, T.prevRoas, ratio) }),
    tile({ label: 'Ads that spent', text: String(nMeta + nGoogle), sub: h('div', { class: 'l7-wn' }, [nMeta ? 'Meta ' + nMeta : null, nGoogle ? 'Google ' + nGoogle + (nGroups ? ' (plus ' + plural(nGroups, 'asset group') + ')' : '') : nGroups ? 'Google ' + plural(nGroups, 'asset group') + ' only' : null, d.tiktokRows.length ? 'TikTok ' + plural(d.tiktokRows.length, 'campaign') : null].filter(Boolean).join(', ') || 'No ads spent') }));

  const root = h('div', { class: 'l7 cx' }, ask('What sold on each platform, and which ads need a new version?', srcs), yday, tiles,
    platformCard(ctx, d, W), h('div', { class: 'l7-pair' }, bestCard(ctx, d, W), wearCard(ctx, d, live)),
    h('div', { class: 'l7-pair' }, testsCard(ctx, d, W), weeksCard(d)),
    ...d.notes.map(n => note(n.text)),
    howFold([...HOW.common, ...HOW.platforms, 'Ads that spent counts single ads on Meta and Google. Performance Max asset groups are not ads and are counted apart; TikTok is counted by campaign.',
      'The change pills compare with the same number of days just before (' + (d.prevWin ? d.prevWin.dates : 'the period before') + ').',
      'New ads by week always shows the last 12 weeks, whatever dates are picked at the top.']));
  return root;
}

/* 2. spend and sales by platform */
function platformCard(ctx, d, W) {
  const plats = d.platforms;
  const T = d.total;
  const top = plats[0];
  const share = T.spend > 0 ? pct(top && top.spend / T.spend) : null;
  const answer = !plats.length || !(T.spend > 0) ? 'No ad platform spent in ' + W + '.'
    : top.label + ' took ' + share + ' of ad spend' + (top.sales != null && top.roas != null ? ' and brought ' + money(top.sales) + ' in sales at ' + ratio(top.roas) + ' ROAS.' : '.')
      + (plats.length > 1 ? ' ' + plats.slice(1).map(p => p.label + ' ' + money(p.spend)).join(', ') + '.' : '');
  const c = card({ title: 'Where the ad money went', win: W, answer });
  if (!plats.length) { c.append(note('No platform has spend in these dates. Pick a longer range at the top' + (isClient(ctx) ? '.' : ', or check Brand settings > Connections.'))); return c; }
  const ads = id => (can(id, 'ads') ? d.rows.filter(r => r.platform === id).length : null);
  const rows = plats.map(p => ({ key: p.id, ...p, share: T.spend ? p.spend / T.spend : null, ads: ads(p.id) }));
  const s = { spend: rankShade(rows, 'spend'), sales: rankShade(rows, 'sales'), roas: rankShade(rows, 'roas') };
  const t = table7({ caption: 'Spend and sales by platform, ' + W, onRow: r => goCreative(ctx, 'what-works', { platform: r.id }), rows, cols: [
    { key: 'label', label: 'Platform', fmt: (v, r) => nameCell({ mark: mark(r.id), label: v, sub: r.ads != null ? plural(r.ads, 'ad') + ' read' : 'By campaign only' }) },
    { key: 'spend', label: 'Spend', num: true, keep: true, fmt: (v, r) => shade(money(v), s.spend.get(r.key)) },
    { key: 'spendChange', label: 'vs before', num: true, drop: true, sort: false, fmt: (v, r) => (r.prevSpend == null ? '' : pillCell(r.spend, r.prevSpend, { neutral: true })) },
    { key: 'sales', label: 'Sales', num: true, keep: true, fmt: (v, r) => (v == null ? whyCell('Not credited', r.why) : shade(money(v), s.sales.get(r.key))) },
    { key: 'salesChange', label: 'vs before', num: true, drop: true, sort: false, fmt: (v, r) => (r.sales == null || r.prevSales == null ? '' : pillCell(r.sales, r.prevSales)) },
    { key: 'roas', label: 'ROAS', num: true, fmt: (v, r) => (v == null ? '' : shade(ratio(v), s.roas.get(r.key))) },
    { key: 'share', label: 'Share of spend', num: true, drop: true, fmt: v => pct(v) },
  ] });
  c.append(h('div', { class: 'cx-key', 'aria-hidden': 'true' }, h('span', null, 'Darker cells rank higher in their column'), h('i', { class: 's4' }), h('span', null, 'best'), h('i', { class: 's1' }), h('span', null, 'lowest')), t);
  return c;
}

/* 3a. best ads across platforms */
function bestCard(ctx, d, W) {
  const best = bestAcross(d.rows, 5);
  const first = best[0];
  const answer = first ? first.name + ' on ' + platformOf(first.platform).label + ' leads: ' + plural(Math.round(first.purchases), 'sale') + ' at ' + ratio(first.roas) + ' ROAS.'
    : d.model === 'platform' ? 'No sales to rank ads by: this brand has no Triple Whale.' : 'No ad has 3 sales yet in ' + W + ', so none is ranked yet.';
  /* Highest ROAS in the dates at the top (3+ sales). The list to remake from is Best ads, Cole's rule over a year
     (pages/creative/best.js), so this card says ROAS, not "best", and links there. */
  const c = card({ title: 'Highest ROAS on any platform', win: W, answer });
  const more = btn('See best ads to remake', { icon: 'arrow', onClick: () => goCreative(ctx, 'best') });
  if (!best.length) { c.append(note(d.model === 'platform' ? WHY.noTw : 'An ad needs 3 Triple Whale sales before it is ranked here. Pick a longer range at the top to see more.'), h('div', { class: 'cx-tools' }, more)); return c; }
  c.append(h('ul', { class: 'cx-list', 'aria-label': 'Best ads' }, best.map(r => {
    const li = h('li', { class: 'cx-li go', tabindex: '0', role: 'link', 'aria-label': r.name + ', ' + ratio(r.roas) + ' ROAS. Open in What works' }, adName(r),
      h('span', { class: 'cx-li-n' }, ratio(r.roas), h('small', null, plural(Math.round(r.purchases), 'sale') + ', ' + money(r.spend))));
    const open = () => goCreative(ctx, 'what-works', r.platform === 'meta' ? { ad: r.id } : { platform: r.platform });
    li.addEventListener('click', open); li.addEventListener('keydown', e => { if (e.key === 'Enter') open(); });
    return li;
  })), h('div', { class: 'cx-tools' }, more));
  return c;
}

/* 3b. wearing out: Meta's refresh rule, read after the page is up */
function wearCard(ctx, d, live) {
  const c = card({ title: 'Wearing out', win: watchDates(d.win.to), sub: 'Meta ads people are tiring of, so you know which need a new version.' });
  const body = h('div');
  const metaAds = d.meta.data ? d.meta.data.ads.filter(a => +a.spend > 0) : [];
  const thumbs = new Map(d.meta.rows.map(r => [r.id, r.thumb]));
  if (!metaAds.length) {
    c.append(h('p', { class: 'l7-ans' }, 'No Meta ads to check.'), note(connected(ctx.brand, 'meta') ? 'No Meta ad spent in these dates.' : 'The refresh rule needs Meta: CTR and frequency per ad, day by day. Meta is not connected for this brand.'));
    return c;
  }
  const ans = h('p', { class: 'l7-ans' }, 'Checking ' + plural(metaAds.filter(a => a.spend >= WATCH_MIN).length, 'Meta ad') + ' with ' + money(WATCH_MIN) + ' or more spent.');
  c.append(ans, body);
  watchFor(ctx.brand, metaAds, { to: d.win.to, alive: live }).then(rows => {
    if (!live()) return;
    const list = wearList(rows), fading = list.filter(r => r.state === 'fading');
    const spend = fading.reduce((t, r) => t + (+r.ad.spend || 0), 0), all = metaAds.reduce((t, a) => t + (+a.spend || 0), 0);
    ans.textContent = fading.length ? plural(fading.length, 'ad is', 'ads are') + ' wearing out, holding ' + pct(all ? spend / all : null) + ' of Meta spend. Each needs a new version.' : 'No Meta ad is wearing out: none has CTR down 20% with frequency up.';
    body.replaceChildren(...[fading.length ? h('ul', { class: 'cx-list' }, fading.slice(0, 3).map(r => h('li', { class: 'cx-li' }, adName({ ...r.ad, platform: 'meta', thumb: r.ad.thumb || thumbs.get(String(r.ad.id)) || null, set: r.ad.adset ? r.ad.adset.name : r.ad.adsetName }), h('span', { class: 'cx-li-n' }, money(r.ad.spend)), h('p', null, wearSentence(r))))) : null,
      h('div', { class: 'cx-tools' }, btn('See them on All ads', { icon: 'arrow', onClick: () => goCreative(ctx, 'what-works', {}, 'wearing') })),
      d.google.rows.length ? note('Google is not checked: it sends no frequency, and no days per ad.') : null].filter(Boolean));
  }, () => { if (live()) { ans.textContent = 'Could not read the days, so no ad is called worn out.'; } });
  return c;
}

/* 4a. tests found by name */
function testsCard(ctx, d, W) {
  const tests = findTests(d.rows, d.tiktokRows);
  const c = card({ title: 'Active tests', win: W, answer: tests.length ? plural(tests.length, 'test') + ' running. In ' + tests[0].name + ', ' + tests[0].verdict.replace(/^\w/, c => (tests[0].winner ? c : c.toLowerCase())) : 'No test is running in these dates.' });
  if (!tests.length) { c.append(note('A test is found by its name: an ad set, ad group or campaign with the word Test in it, like "Test | Hook A vs B". Name the next one that way and it shows here and on Tests.')); return c; }
  c.append(h('ul', { class: 'cx-list' }, tests.slice(0, 4).map(t => h('li', { class: 'cx-li' },
    h('span', { class: 'cx-ad' }, h('span', { class: 'cx-ad-m', 'aria-hidden': 'true' }, mark(t.platform)), h('span', { class: 'cx-ad-t' }, h('span', { class: 'cx-ad-n' }, t.name), h('small', null, plural(t.rows.length, 'ad') + ' in this ' + t.level))),
    h('span', { class: 'cx-li-n' }, money(t.spend), h('small', null, t.sales != null ? money(t.sales) + ' sales' : 'Sales not split'))))),
    h('div', { class: 'cx-tools' }, btn('Open Tests', { icon: 'arrow', onClick: () => goCreative(ctx, 'tests') })));
  return c;
}

/* 4b. new ads by week: its own 12 week window */
function weeksCard(d) {
  const wk = weekColumns(d.meta.data ? d.meta.data.weeks : []);
  const total = wk.reduce((t, x) => t + (x.launched || 0), 0);
  const last = wk[wk.length - 1];
  const c = card({ title: 'New Meta ads by week', win: 'Last 12 weeks', own: true, answer: wk.length ? plural(total, 'new ad') + ' in 12 weeks' + (last ? ', ' + last.launched + ' in the week of ' + md(last.date) + '.' : '.') : 'No weekly read for Meta yet.' });
  if (!wk.length) { c.append(note('This chart needs Meta ad rows by week. It fills after the nightly Meta read.')); return c; }
  const points = wk.map(x => ({ label: md(x.date), value: x.launched || 0, tip: { t: 'Week of ' + md(x.date), v: plural(x.launched || 0, 'new ad'), s: x.fresh != null ? pct(x.fresh) + ' of spend on new ads' : null } }));
  c.append(withTable(barChart({ points, axis: v => String(Math.round(v)), height: 200, bestLabel: 'Most new ads' }),
    { caption: 'New Meta ads by week', rows: wk.map(x => ({ name: 'Week of ' + md(x.date), n: x.launched || 0, fresh: x.fresh })), cols: [
      { key: 'name', label: 'Week', sort: false }, { key: 'n', label: 'New ads', num: true, keep: true }, { key: 'fresh', label: 'Spend on new ads', num: true, keep: true, fmt: v => pct(v) }] }));
  return c;
}
