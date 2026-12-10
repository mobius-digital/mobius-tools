/* Creative > Wearing out (the new look only; Hiro game plan step 4, 2026-12-10).
   Its question: which ads are wearing out and need a new version?
   Its job: send each one to production as a new version before its sales drop. The rule is the refresh rule Cole
   approved (memory ad-calls-v2): CTR down 20% or more AND frequency up, last 7 days against the 7 before. Close (CTR
   down 10 to 20% with frequency up) is a watch, not a call. The words are Refresh, never Cut: the cut call belongs to
   the daily ad calls on cost, and the main ad of a working ad set stays on (ad set first).
     Platform chips (All, Meta, Google, TikTok; ?platform=), then one card per state: wearing out, slipping, and a
     count of steady and not judged ads. A row opens the ad in What works (its sheet has Pause and Make a new version
     for the team). Google and TikTok say in a note why the rule cannot run on them yet.
   Reads: all/reads.js everythingFor, then ww/reads.js watchFor (the What works watch read, cached). Read only. */

import { h } from '../../kit/v7-dom.js';
import { card, tile, stateChip, stateBox } from '../../kit/v7.js';
import { headSource, headAsOf, SHELF } from '../../heads.js';
import { everythingFor, connected } from './all/reads.js';
import { watchFor, goalsFor, aovOf } from './ww/reads.js';
import { watchSummary, verdict, WATCH_MIN } from './ww/watch.js';
import { wearList, wearSentence, HOW, WHY, platformOf } from './all/model.js';
import { cxStyles, isClient, holdFocus, watchDates, note, howFold, adName, ask, pageFrame, platformChips, money, pct, plural, winText, waiting } from './all/view.js';
import { goCreative } from './overview.js';

let FRAME = null;
const param = k => { try { return new URLSearchParams(location.search).get(k); } catch { return null; } };
const setParam = (k, v) => { try { const u = new URL(location.href); v ? u.searchParams.set(k, v) : u.searchParams.delete(k); history.replaceState(history.state, '', u.pathname + u.search + u.hash); } catch {} };

export default {
  title: 'Wearing out',
  controls: ['range'],
  render(el, ctx) {
    cxStyles();
    if (FRAME) FRAME.stop();
    if (!ctx.brand) { el.replaceChildren(h('div', { class: 'l7 cx' }, stateBox({ kind: 'empty', title: 'Pick a brand', text: 'Wearing out shows one brand’s ads. Pick a brand at the top.' }))); return; }
    FRAME = pageFrame(el, { words: 'Checking which ads are wearing out', failTitle: 'Wearing out did not load', read: () => everythingFor(ctx), draw: (d, live) => draw(ctx, d, live) });
    FRAME.run(false);
  },
  cleanup() { if (FRAME) FRAME.stop(); FRAME = null; },
};

function draw(ctx, d, live) {
  if (d.state === 'error') throw new Error(d.stateNote || 'No platform answered');
  const src = [headSource({ id: 'meta', name: 'Meta days per ad', asOf: d.asOf, error: null, shelf: SHELF.nightly })];
  ctx.setHead({ asOf: headAsOf(src), sources: src });
  const W = winText(d.win);
  const plats = d.platforms.filter(p => ['meta', 'google', 'tiktok'].includes(p.id));
  if (!plats.some(p => p.id === 'meta') && connected(ctx.brand, 'meta') && d.meta.rows.length) plats.unshift({ id: 'meta', label: 'Meta' });
  const want = param('platform');
  const st = { platform: plats.some(p => p.id === want) ? want : 'all', rows: null, goals: null, failed: false };
  const metaAds = d.meta.data ? d.meta.data.ads.filter(a => +a.spend > 0) : [];
  const holder = h('div', { class: 'cx' }, waiting('Reading 14 days for each Meta ad with ' + money(WATCH_MIN) + ' or more spent', 'rows'));
  const chips = h('div');
  const paint = () => {
    const back = holdFocus(chips);
    chips.replaceChildren(platformChips([{ id: 'all', label: 'All' }, ...plats.map(p => ({ id: p.id, label: platformOf(p.id).label }))], st.platform, id => { st.platform = id; setParam('platform', id === 'all' ? null : id); paint(); }));
    back();
    if (st.platform !== 'all' && st.platform !== 'meta') {
      const c = card({ title: platformOf(st.platform).label + ' ads', win: W, answer: 'The refresh rule cannot run on ' + platformOf(st.platform).label + ' yet.' });
      c.append(note(st.platform === 'google' ? WHY.googleDays : WHY.tiktokDays));
      holder.replaceChildren(c);
      return;
    }
    if (!metaAds.length) { holder.replaceChildren(note(connected(ctx.brand, 'meta') ? 'No Meta ad spent in ' + W + ', so there is nothing to check. Pick a longer range at the top.' : 'The refresh rule needs Meta, and Meta is not connected for this brand.')); return; }
    if (st.failed) { holder.replaceChildren(stateBox({ kind: 'error', title: 'Could not read the days', text: 'No ad is called worn out without its days. Try again in a minute.', action: 'Try again', onAction: () => FRAME && FRAME.run(true) })); return; }
    if (!st.rows) return;
    holder.replaceChildren(...lists(ctx, d, st, metaAds, W));
  };
  paint();
  Promise.all([watchFor(ctx.brand, metaAds, { to: d.win.to, alive: live }), goalsFor(ctx.brand, { aov: aovOf(metaAds) }).catch(() => null)])
    .then(([rows, goals]) => { if (!live()) return; st.rows = rows; st.goals = goals; paint(); }, () => { if (live()) { st.failed = true; paint(); } });
  return h('div', { class: 'l7 cx' }, ask('Which ads are wearing out and need a new version?', ['meta']), chips,
    d.win.forToday ? note('Showing yesterday, ' + d.win.dates + ': ad rows land after the nightly read.') : null, holder,
    howFold(['The rule: CTR down 20% or more and frequency up, the 7 days ending on the last day picked (' + watchDates(d.win.to) + '). People have seen the ad and stopped clicking.',
      'Slipping: CTR down 10 to 20% with frequency up. Watch it, nothing to change yet.',
      'Every Meta ad with ' + money(WATCH_MIN) + ' or more spent in the dates is checked. An ad with under 3 days in either week is not judged.',
      'CTR is clicks over impressions; frequency is impressions over reach, both Meta’s own, by day.',
      'The answer is always a new version, never turning the ad off: an ad that still meets goal, or that carries its ad set, keeps running while the new version is made.',
      'Google and TikTok are not checked: there is no frequency and no days per ad for them yet.']));
}

function lists(ctx, d, st, metaAds, W) {
  const rows = st.rows || [];
  const thumbs = new Map(d.meta.rows.map(r => [r.id, r.thumb]));
  const s = watchSummary(rows, metaAds, WATCH_MIN);
  const list = wearList(rows);
  const fading = list.filter(r => r.state === 'fading'), close = list.filter(r => r.state === 'close');
  const all = metaAds.reduce((t, a) => t + (+a.spend || 0), 0);
  const fSpend = fading.reduce((t, r) => t + (+r.ad.spend || 0), 0);
  const out = [h('div', { class: 'l7-krow', role: 'group', 'aria-label': 'Wearing out, ' + W },
    tile({ label: 'Wearing out', text: String(fading.length), sub: h('div', { class: 'l7-wn' }, fading.length ? pct(all ? fSpend / all : null) + ' of Meta spend' : 'None in ' + watchDates(d.win.to).split(' vs ')[0]) }),
    tile({ label: 'Slipping', text: String(close.length), sub: h('div', { class: 'l7-wn' }, 'CTR down 10 to 20%') }),
    tile({ label: 'Holding up', text: String(Math.max(0, (s.judged || 0) - fading.length - close.length)), sub: h('div', { class: 'l7-wn' }, 'of ' + plural(s.judged || 0, 'ad') + ' judged') }),
    tile({ label: 'Not judged', text: String((s.few || 0) + (s.failed || 0)), sub: h('div', { class: 'l7-wn' }, 'Too few days or not read') }))];
  const row = r => {
    const v = st.goals ? verdict(r, st.goals) : { text: '' };
    /* a client reads what happens next in plain words, not the team's own process */
    const vt = isClient(ctx) ? v.text.replace(/the daily ad calls decide if it stays\./, 'we are reviewing it.') : v.text;
    const li = h('li', { class: 'cx-li go', tabindex: '0', role: 'link', 'aria-label': r.ad.name + '. Open in What works' },
      adName({ ...r.ad, platform: 'meta', thumb: r.ad.thumb || thumbs.get(String(r.ad.id)) || null, set: r.ad.adset ? r.ad.adset.name : r.ad.adsetName }),
      h('span', { class: 'cx-li-n' }, money(r.ad.spend), h('small', null, r.state === 'fading' ? 'Wearing out' : 'Slipping')),
      h('p', null, wearSentence(r) + (vt ? ' ' + vt : '')));
    const open = () => goCreative(ctx, 'what-works', { ad: r.ad.id });
    li.addEventListener('click', open); li.addEventListener('keydown', e => { if (e.key === 'Enter') open(); });
    return li;
  };
  const f = card({ title: 'Wearing out', win: watchDates(d.win.to), answer: fading.length ? plural(fading.length, 'ad needs', 'ads need') + ' a new version. The biggest is ' + fading[0].ad.name + ' at ' + money(fading[0].ad.spend) + '.' : 'No Meta ad is wearing out: none has CTR down 20% with frequency up.' });
  f.append(fading.length ? h('ul', { class: 'cx-list' }, fading.map(row)) : note('Nothing to refresh in these two weeks. Ads that start to slip show in the card below first.'));
  out.push(f);
  const c = card({ title: 'Slipping', win: watchDates(d.win.to), answer: close.length ? plural(close.length, 'ad has', 'ads have') + ' CTR down 10 to 20% with frequency up. Nothing to change yet.' : 'No ad is slipping.' });
  if (close.length) c.append(h('ul', { class: 'cx-list' }, close.map(row)));
  out.push(c);
  if (st.platform === 'all' && (d.google.rows.length || d.tiktokRows.length)) out.push(note([d.google.rows.length ? WHY.googleDays : null, d.tiktokRows.length ? WHY.tiktokDays : null].filter(Boolean).join(' ')));
  return out;
}
