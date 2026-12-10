/* Creative > Themes (the new look only; Hiro game plan step 4, 2026-12-10; Hiro's Campaign Tags group summary).
   Its question: which angles, formats and hooks sell?
   Its job: pick what the next batch of ads should be about. A group opens its ads.
     Group by (Angle, Format, Hook; the address keeps it, ?by=), then one table: a row per group with its ads, spend,
     sales, ROAS, CPA and share of spend, spend and sales with a change pill against the period before, cells shaded by
     rank. A row opens "Ads in <group>" under it (the address keeps it, ?group=).
   Tags: angle (the production card the ad came from), format (the ad name's last part, or the picture type) and hook
   (the app's picture and video tagger) exist for Meta only. Google joins Format with its own ad type; Angle and Hook say in
   a note that Google and TikTok carry no tags, never a made up tag. Read only. */

import { h } from '../../kit/v7-dom.js';
import { card, table7, select7, stateBox } from '../../kit/v7.js';
import { headSource, headAsOf, SHELF } from '../../heads.js';
import { everythingFor } from './all/reads.js';
import { themeGroups, themeSentence, themeOf, THEME_BY, UNTAGGED, rankShade, HOW, WHY } from './all/model.js';
import { cxStyles, holdFocus, whyCell, note, howFold, adsTable, shade, ask, pageFrame, pillCell, money, cents, ratio, pct, plural, winText } from './all/view.js';
import { goCreative } from './overview.js';

let FRAME = null;
const param = k => { try { return new URLSearchParams(location.search).get(k); } catch { return null; } };
const setParam = (k, v) => { try { const u = new URL(location.href); v ? u.searchParams.set(k, v) : u.searchParams.delete(k); history.replaceState(history.state, '', u.pathname + u.search + u.hash); } catch {} };

export default {
  title: 'Themes',
  controls: ['range'],
  render(el, ctx) {
    cxStyles();
    if (FRAME) FRAME.stop();
    if (!ctx.brand) { el.replaceChildren(h('div', { class: 'l7 cx' }, stateBox({ kind: 'empty', title: 'Pick a brand', text: 'Themes shows one brand’s ads. Pick a brand at the top.' }))); return; }
    FRAME = pageFrame(el, { words: 'Grouping ads by angle, format and hook', failTitle: 'Themes did not load', read: () => everythingFor(ctx, { prev: true }), draw: d => draw(ctx, d) });
    FRAME.run(false);
  },
  cleanup() { if (FRAME) FRAME.stop(); FRAME = null; },
};

function draw(ctx, d) {
  if (d.state === 'error') throw new Error(d.stateNote || 'No platform answered');
  const src = [headSource({ id: 'triple_whale', name: 'Ads on every platform', asOf: d.asOf, error: null, shelf: SHELF.nightly })];
  ctx.setHead({ asOf: headAsOf(src), sources: src });
  const W = winText(d.win);
  const st = { by: THEME_BY.some(t => t.id === param('by')) ? param('by') : 'angle', group: param('group') };
  const holder = h('div', { class: 'cx' });
  const paint = () => { const back = holdFocus(holder); holder.replaceChildren(...body(ctx, d, st, W, paint)); back(); };
  paint();
  return h('div', { class: 'l7 cx' }, ask('Which angles, formats and hooks sell?', ['meta', d.google.rows.length ? 'google' : null, d.model !== 'platform' ? 'tw' : null].filter(Boolean)),
    d.win.forToday ? note('Showing yesterday, ' + d.win.dates + ': ad rows land after the nightly read.') : null,
    d.prevFailed ? note('The days before ' + (d.prevWin ? d.prevWin.dates : 'these dates') + ' did not load, so no group is compared. Try again in a minute.') : null, holder,
    ...d.notes.map(n => note(n.text)),
    howFold([...HOW.common,
      'Angle comes from the production card each Meta ad was made from (the number its name starts with).',
      'Format is the last part of a Meta ad’s name after a bar (Video, Static, UGC), else its picture type. On Google it is the ad’s own type (Search, Performance Max).',
      'Hook is read from each Meta ad’s picture or video. A new ad gets its tags after the nightly read.',
      'Untagged holds the ads with no tag of that kind. It is never split up or guessed.',
      'The change pills compare each group with the same group in the days just before (' + (d.prevWin ? d.prevWin.dates : 'the period before') + '). New means the group had no ads then.',
      'Lead ads are left out: they buy leads, not sales.']));
}

function body(ctx, d, st, W, paint) {
  const t = themeOf(st.by);
  const groups = themeGroups(d.rows, st.by, d.prevRows || []);
  const hasBefore = !!d.prevRows;
  const pick = select7({ value: st.by, label: 'Group by', options: THEME_BY.map(x => ({ value: x.id, label: 'Group by: ' + x.label })), onChange: v => { st.by = v; st.group = null; setParam('by', v); setParam('group', null); paint(); } });
  const c = card({ title: 'Ads by ' + t.label.toLowerCase(), win: W, answer: themeSentence(groups, t.label, v => ratio(v)) });
  c.append(h('div', { class: 'cx-tools' }, pick.el || pick));
  const out = [c];
  const gNote = st.by !== 'format' && d.google.rows.length ? note(WHY.googleTags) : null;
  const tNote = d.tiktokRows.length ? note(WHY.tiktokTags) : null;
  if (!groups.length) {
    c.append(note(d.rows.length ? 'No Meta ad spent in these dates, and only Meta ads carry ' + t.label.toLowerCase() + ' tags.' : 'No ad spent in ' + W + '. Pick a longer range at the top.'), ...[gNote, tNote].filter(Boolean));
    return out;
  }
  if (groups.every(g => g.key === UNTAGGED)) c.append(note('No ad carries a ' + t.label.toLowerCase() + ' tag yet. ' + (st.by === 'angle' ? 'Angles come from production cards: an ad made from a card gets its angle after the nightly read.' : 'Hooks are read from each ad’s picture or video after the nightly read.')));
  const s = { spend: rankShade(groups, 'spend', { id: g => g.key }), sales: rankShade(groups, 'sales', { id: g => g.key }), roas: rankShade(groups, 'roas', { id: g => g.key }), cpa: rankShade(groups, 'cpa', { id: g => g.key, lowBetter: true }) };
  const open = g => { st.group = st.group === g.key ? null : g.key; setParam('group', st.group); paint(); requestAnimationFrame(() => { const x = document.getElementById('cx-group'); if (x) x.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }); };
  c.append(table7({ caption: 'Ads by ' + t.label.toLowerCase() + ', ' + W, rows: groups, onRow: open, cols: [
    { key: 'key', label: t.label, fmt: (v, g) => {
      const n = h('span', { class: 'cx-ad-t' }, h('span', { class: 'cx-ad-n' }, v), h('small', null, plural(g.ads, 'ad') + (g.small ? ', small sample' : '')));
      /* the row says whether its ads are open below, and keeps the keyboard after a redraw */
      queueMicrotask(() => { const tr = n.closest('tr'); if (tr) { tr.setAttribute('aria-expanded', String(st.group === v)); tr.dataset.fk = 'group:' + v; } });
      return n; } },
    { key: 'spend', label: 'Spend', num: true, fmt: (v, g) => shade(money(v), s.spend.get(g.key)) },
    { key: 'spendChange', label: 'vs before', num: true, drop: true, sort: false, fmt: (v, g) => (hasBefore ? pillCell(g.spend, g.prevSpend, { neutral: true }) : '') },
    { key: 'sales', label: 'Sales', num: true, keep: true, fmt: (v, g) => (v == null ? whyCell('Not credited', d.model === 'platform' ? WHY.noTwRow : 'No ad in this group has Triple Whale sales: Google asset groups and lead ads are not credited.') : shade(money(v), s.sales.get(g.key))) },
    { key: 'salesChange', label: 'vs before', num: true, drop: true, sort: false, fmt: (v, g) => (g.sales == null || !hasBefore ? '' : pillCell(g.sales, g.prevSales)) },
    { key: 'roas', label: 'ROAS', num: true, keep: true, fmt: (v, g) => (v == null ? '' : shade(ratio(v), s.roas.get(g.key))) },
    { key: 'cpa', label: 'CPA', num: true, drop: true, fmt: (v, g) => (v == null ? '' : shade(cents(v), s.cpa.get(g.key))) },
    { key: 'share', label: 'Share of spend', num: true, fmt: v => pct(v) },
  ] }), ...[gNote, tNote].filter(Boolean));
  const g = st.group && groups.find(x => x.key === st.group);
  if (g) {
    const ads = card({ title: 'Ads in ' + g.key, win: W, answer: plural(g.ads, 'ad') + ', ' + money(g.spend) + ' spent' + (g.sales != null ? ', ' + money(g.sales) + ' in sales at ' + ratio(g.roas) + ' ROAS.' : '.') });
    ads.id = 'cx-group';
    ads.append(adsTable(g.rows, { caption: 'Ads in ' + g.key, onRow: r => goCreative(ctx, 'what-works', r.platform === 'meta' ? { ad: r.id } : { platform: r.platform }) }));
    out.push(ads);
  }
  return out;
}
