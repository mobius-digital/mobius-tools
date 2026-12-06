/* Creative > What works. "Which ads and ideas meet goal here, and which are tiring?" Meta only, read only.
   1. Four tiles: Ads that spent; Spend on ads meeting goal (Meeting goal / Under goal / Too early, each part filters
      the wall); Spend on ads under 14 days old (the worker's weekly basis, same as its 12 week line); Ads fading.
   2. The ad wall (kit adCard), three rows then "Show all N ads"; state chips, sort, Wall / Table.
   3. Group by Ad / Angle / Format / Type: the worker's rollups, share of spend over share of sales; a row filters the wall.
   4. Fading: the 12 biggest ads aged 8+ days, one day read each (3 at a time), the last 7 days to the window's end vs
      the 7 before. A failed or too-short read is never counted as "not fading".
   5. When ads tire here: cost per sale by age, with the goal line.  6. New ads by week, 12 weeks.
   New look (look.js isV7) only: 4 is the fatigue watch list instead (ww/watch.js, ww/watch-view.js): EVERY ad with
      $50+ spend (a minimum spend control, $50 up), 50 ads a read through /api/hub/ad-days-each, 2 reads at a time, with
      "Checked N of M" as they land; each row has a 14 day CTR line and a frequency line, the change, spend, a red chip
      only when fading, and Refresh words, never Cut (above goal or the main ad of a working set: keep it running).
      The old look keeps the 12 ad check exactly as it was.
   Goal state follows the brand's goal measure (Brand settings goal_metric); a failed goal read says "Goal not loaded".
   Thumbnails come after the first draw (metrics.adCreatives; the creative read has none).
   A card opens the Ads page's ad sheet (pages/ads/detail.js openAdPanel, ?panel=ad-<id>) over the wall.
   Reads: pages/creative/ww/reads.js (GET only). No writes, no write.js import. No load(): the page reads inside
   render with a ticket (as production.js); a newer saved answer (lx:fresh) redraws here only when no sheet is open. */

import { h, swap, ic, addStyles, empty, skeleton, errorState, staleStamp, srcIcon, segmented, select, sparkline, barChart, adCard, dataTable, hbar, pill, openFromAddress, panelOpen } from '../../kit.js';
import { headSource, headAsOf, SHELF } from '../../heads.js';
import { fmtValue, money, pct, NONE } from '../../fmt.js';
import { settingNow, saveSetting } from '../../data.js';
import { localDate, adRowsWindow } from '../../window.js';
import { openAdPanel } from '../ads/detail.js';
import { creativeFor, goalsFor, fadingFor, watchFor, thumbsFor, aovOf } from './ww/reads.js';
import { drawWatch, watchTileText } from './ww/watch-view.js';
import { WATCH_MIN, MIN_OPTIONS, paintLater } from './ww/watch.js';
import { isV7 } from '../../look.js';
import { tileModel, goalState, STATES, STATE_LABEL, groupRows, groupOf, groupName, GROUPS, SORTS, sortAds, filterAds, firstRows,
  fadingSummary, sourceLine, modelFor, tireColumns, crossesAt, weekColumns, hasGoal, cardGoal, goalWords, countText, meetingText, freshNow, rebindFadeRows, applyThumbs, DASH, FADE_MAX } from './ww/model.js';
import { CSS } from './ww/styles.js';

const VIEW = 'whatworks.view', SORT = 'whatworks.sort', WMIN = 'whatworks.watchMin', WSORT = 'whatworks.watchSort';
let ALIVE = false, TICKET = 0, ON_FRESH = null, KEEP = null, WAIT = null, V7MOD = null;
const phone = () => typeof innerWidth !== 'undefined' && innerWidth < 768;
const playing = () => typeof document !== 'undefined' && !!document.querySelector('.ad-th.playing');
const stopWait = () => { if (WAIT) { clearInterval(WAIT); WAIT = null; } };
const pctText = v => (v == null ? DASH : pct(v));
const THUMBS_FIRST = 60;

const page = {
  title: 'What works',
  controls: ['range', 'compare', 'attribution'],
  render(el, ctx) {
    /* the new look (DESIGN.md v7) draws its own page from the same reads (ww7.js); the old look is untouched */
    if (isV7()) { import('./ww7.js').then(M => { V7MOD = M; M.renderWhatWorks7(el, ctx); }); return; }
    run(el, ctx, false);
  },
  cleanup() {
    if (V7MOD) V7MOD.cleanupWhatWorks7();
    ALIVE = false; TICKET++; KEEP = null; stopWait();
    if (ON_FRESH) { try { window.removeEventListener('lx:fresh', ON_FRESH); } catch {} ON_FRESH = null; }
  },
};
export default page;

/* one run = one ticket: a Refresh or a redraw starts a new run, and the old run's late answers and its remaining
   day reads are dropped */
function run(el, ctx, fresh) {
  addStyles('ww-css', CSS);
  const my = ++TICKET;
  ALIVE = true;
  const alive = () => my === TICKET && ALIVE;
  /* a newer saved answer came in: draw again, but never under an open sheet or a playing video */
  if (ON_FRESH) window.removeEventListener('lx:fresh', ON_FRESH);
  stopWait();
  ON_FRESH = () => {
    if (!ALIVE) return;
    if (!panelOpen() && !playing()) { run(el, ctx, false); return; }
    /* skipped under an open sheet or a playing video: remembered, and drawn when the sheet closes and the video stops */
    if (!WAIT) WAIT = setInterval(() => { if (!ALIVE) { stopWait(); return; } if (!panelOpen() && !playing()) { stopWait(); run(el, ctx, false); } }, 500);
  };
  window.addEventListener('lx:fresh', ON_FRESH);
  const root = h('div', { class: 'ww' }, skeleton('tile', 4), skeleton('row', 6));
  /* a redraw in place keeps the old page up until the new one is ready */
  if (!el.querySelector('.ww') || fresh) swap(el, root);
  const put = node => { if (!alive()) return; if (root.parentNode !== el) swap(el, root); swap(root, ...[].concat(node)); };
  if (!ctx.brand) {
    put(empty({ title: 'Pick a brand', text: "What works shows one brand's ads. Pick a brand at the top.", icon: 'image' }));
    return;
  }
  const model = modelFor(ctx.attribution, ctx.brand);
  const fail = e => put(errorState({ title: 'Could not load What works', text: (e && e.message) || 'Check the connection and try again.', onRetry: () => run(el, ctx, true) }));
  /* today alone has no ad rows until the night read: the page reads yesterday and says so (window.js adRowsWindow) */
  const rowsWin = adRowsWindow(ctx.win);
  creativeFor(ctx.brand, rowsWin, model, { fresh, watch: isV7() }).then(async data => {
    if (!alive()) return;
    if (data.state === 'error') { fail(new Error(data.stateNote)); return; }
    data.win = rowsWin;
    const goals = await goalsFor(ctx.brand, { aov: aovOf(data.ads) });
    if (!alive()) return;
    if (root.parentNode !== el) swap(el, root);
    draw(root, ctx, { data, goals, model, fresh, alive, refresh: () => run(el, ctx, true) });
  }).catch(fail);
}

function draw(root, ctx, { data, goals, model, fresh, alive, refresh }) {
  const brand = ctx.brand, win = data.win || ctx.win, cur = brand.currency, V7 = isV7();
  const ads = data.ads.filter(a => a.spend != null && a.spend > 0);
  const tiles = tileModel({ state: data.state, ads: data.ads }, goals);
  const keepKey = [brand.id, win.from, win.to, model].join('|');
  const same = KEEP && KEEP.key === keepKey;
  const kept = same ? KEEP.st : null;
  /* a redraw keeps the filters, the thumbnails already read and the last fading rows (until the new reads land) */
  const thumbs = same && KEEP.thumbs ? KEEP.thumbs : new Map();
  applyThumbs(ads, thumbs);
  const lastFade = kept ? rebindFadeRows(kept.fadeRows, ads) : null;
  const st = kept ? { ...kept, states: new Set(kept.states), fadeRows: lastFade, fading: lastFade ? new Set(lastFade.filter(r => r.state === 'fading').map(r => r.ad.id)) : null }
    : { states: new Set(), group: 'ad', key: null, sort: settingNow(SORT, 'spend'), view: settingNow(VIEW, 'wall'), all: false, fading: null, fadeRows: null,
      watchRows: null, watchMin: MIN_OPTIONS.includes(+settingNow(WMIN, WATCH_MIN)) ? +settingNow(WMIN, WATCH_MIN) : WATCH_MIN, watchSort: settingNow(WSORT, 'spend') === 'drop' ? 'drop' : 'spend', watchAll: false };
  if (kept && kept.watchRows) { st.watchRows = rebindFadeRows(kept.watchRows, ads); if (V7) st.fading = new Set(st.watchRows.filter(r => r.state === 'fading').map(r => r.ad.id)); }
  KEEP = { key: keepKey, st, thumbs };
  const today = win.to || localDate(brand.tz);
  const line = sourceLine(model);
  const goalForCard = cardGoal(goals);
  const asked = new Set(thumbs.keys());

  const openAd = ad => {
    const siblings = ads.filter(a => a.adsetId && a.adsetId === ad.adsetId);
    const setSpend = ad.adset && ad.adset.spend != null ? ad.adset.spend : siblings.reduce((t, a) => t + (a.spend || 0), 0);
    const adset = ad.adsetId ? { id: ad.adsetId, name: (ad.adset && ad.adset.name) || ad.adsetName || 'Ad set', spend: setSpend, roas: ad.adset ? ad.adset.roas : null, cpa: ad.adset ? ad.adset.cpa : null, purchases: ad.adset ? ad.adset.purchases : null } : null;
    openAdPanel({ ad, adset, campaign: ad.campaign ? { name: ad.campaign } : null, siblings, goal: goals.roas, goalCost: goals.cpa, brand, win, model, onOpen: openAd });
  };

  /* head: who counts what. The new look gives the read time to the top bar (the one Refresh), not this row */
  if (V7) { const src = [headSource({ id: line.logo || 'meta', name: 'Ad rows (' + line.text + ')', asOf: data.asOf, error: data.state === 'error' ? data.stateNote || 'failed' : null, shelf: SHELF.nightly })]; ctx.setHead({ asOf: headAsOf(src), sources: src }); }
  const top = h('div', { class: 'ww-top' }, h('span', { class: 'ww-src' }, srcIcon(line.logo, { size: 14 }), h('span', null, line.text)),
    win.forToday ? h('span', { class: 'ww-src' }, 'Showing yesterday, ' + win.dates + ': Meta sends ad rows once a night, so today has none yet.') : null, h('span', { class: 'sp' }),
    staleStamp({ asOf: data.asOf, onRefresh: refresh }));

  /* 1. tiles */
  const tilesEl = h('div', { class: 'ww-tiles', role: 'group', 'aria-label': 'Creative health' });
  const fadeTile = h('div', { class: 'ww-tile' }, h('span', null, 'Ads fading'), h('b', null, ads.length ? '…' : DASH), h('small', null, ads.length ? (V7 ? 'Checking every ad with $50+ spend' : 'Checking the biggest ads') : 'No ads spent in ' + win.dates));
  function drawTiles() {
    const t1 = h('div', { class: 'ww-tile' }, h('span', null, 'Ads that spent'), h('b', null, countText(tiles.count, tiles.capped)),
      h('small', null, tiles.capped ? 'The 400 biggest ads, ' + win.dates : win.dates));
    const split = tiles.split;
    const parts = split ? split.parts.filter(p => p.spend > 0) : [];
    const bar = parts.length ? h('div', { class: 'ww-split', role: 'group', 'aria-label': 'Spend by goal state' }, parts.map(p => {
      const b = h('button', { type: 'button', class: p.id, style: { flex: String(p.spend) }, 'aria-pressed': String(st.states.has(p.id)), 'aria-label': `${p.label}: ${p.pct}% of spend, ${p.n} ads. Shows only these ads.`, title: `${p.label}: ${p.pct}%` });
      b.addEventListener('click', () => toggleState(p.id));
      return b;
    })) : null;
    let goalLine = null;
    if (tiles.state === 'ok' && tiles.notLoaded) {
      const retry = h('button', { type: 'button', class: 'btn ghost sm' }, ic('refresh'), ' Try again');
      retry.addEventListener('click', refresh);
      goalLine = h('small', null, 'Goal not loaded. ', retry);
    } else if (tiles.state === 'ok' && tiles.noGoal) goalLine = h('small', null, 'No goal set for Meta');
    const t2 = h('div', { class: 'ww-tile' }, h('span', null, 'Spend on ads meeting goal'),
      h('b', null, tiles.state !== 'ok' || tiles.noGoal ? DASH : meetingText(split)),
      goalLine || bar,
      !goalLine && parts.length ? h('div', { class: 'ww-keys' }, parts.map(p => h('span', null, h('i', { class: p.id }), `${p.label} ${p.pct}%`))) : null,
      !goalLine && goalWords(goals) ? h('small', null, 'Judged on ' + goalWords(goals)) : null);
    const wk = weekColumns(data.weeks);
    const freshV = tiles.state === 'ok' ? freshNow(data.weeks) : null;
    const t3 = h('div', { class: 'ww-tile' }, h('span', null, 'Spend on ads under 14 days old'), h('b', null, pctText(freshV)),
      wk.some(w => w.fresh != null) ? sparkline(wk.map(w => w.fresh), { width: 160, height: 28, label: 'Share of spend on new ads, last 12 weeks' }) : null,
      h('small', null, wk.length ? 'Last 7 days; the line is 12 weeks' : 'No weekly read'));
    swap(tilesEl, t1, t2, t3, fadeTile);
  }
  function drawFadeTile() {
    if (V7) {
      if (!st.watchRows) return;
      const t = watchTileText(st.watchRows, ads, st.watchMin, cur);
      const shown = st.watchRows.filter(r => r.state === 'fading' && r.ad.spend >= st.watchMin).slice(0, 4);
      swap(fadeTile, h('span', null, 'Ads fading'), h('b', null, t.big), t.lines.map(x => h('small', null, x)),
        shown.length ? h('div', { class: 'ww-thumbs' }, shown.map(r => (r.ad.thumb ? h('img', { src: r.ad.thumb, alt: '', loading: 'lazy' }) : h('span', { 'aria-hidden': 'true' })))) : null);
      return;
    }
    if (!st.fadeRows) return;
    const s = fadingSummary(st.fadeRows, ads, goals);
    const shown = st.fadeRows.filter(r => r.state === 'fading').slice(0, 4);
    if (s.n == null) { swap(fadeTile, h('span', null, 'Ads fading'), h('b', null, DASH), h('small', null, s.note)); return; }
    swap(fadeTile, h('span', null, 'Ads fading'), h('b', null, String(s.n)),
      h('small', null, `${s.checked} of ${s.picked} checked` + (s.n ? ', holding ' + pctText(s.share) + ' of spend' : '')),
      shown.length ? h('div', { class: 'ww-thumbs' }, shown.map(r => (r.ad.thumb ? h('img', { src: r.ad.thumb, alt: '', loading: 'lazy' }) : h('span', { 'aria-hidden': 'true' })))) : null,
      s.n && hasGoal(goals) ? h('small', null, `${s.meeting} of ${s.n} also meet goal`) : null);
  }

  /* 2 and 3. the wall, with group by and the state chips */
  const toolsEl = h('div', { class: 'ww-tools' }), chipsEl = h('div', { class: 'ww-chips', role: 'group', 'aria-label': 'Show ads' });
  const groupsEl = h('div', { class: 'ww-groups' }), wallEl = h('div'), moreEl = h('div', { class: 'ww-more' });
  function toggleState(id) { st.states.has(id) ? st.states.delete(id) : st.states.add(id); st.all = false; drawTiles(); drawWall(); }
  function drawTools() {
    const grp = segmented(GROUPS.map(g => ({ id: g.id, label: g.label })), st.group, id => { st.group = id; st.key = null; drawGroups(); drawWall(); }, { label: 'Group by', size: 'sm' });
    const sort = select({ value: st.sort, options: SORTS, label: 'Sort by', showLabel: true, size: 'sm', onChange: v => { st.sort = v; saveSetting(SORT, v); drawWall(); } });
    const view = segmented([{ id: 'wall', label: 'Wall' }, { id: 'table', label: 'Table' }], st.view, v => { st.view = v; saveSetting(VIEW, v); drawWall(); }, { label: 'Show as', size: 'sm' });
    swap(toolsEl, h('span', { class: 'muted' }, 'Group by'), grp, h('span', { class: 'sp' }), sort, view);
  }
  function drawChips() {
    const n = id => (id === 'fading' ? (st.fading ? st.fading.size : 0) : ads.filter(a => goalState(a, goals) === id).length);
    const list = [...(hasGoal(goals) ? STATES.map(s => s.id) : []), ...(st.fading && st.fading.size ? ['fading'] : [])];
    swap(chipsEl, list.map(id => {
      const b = h('button', { type: 'button', class: 'chip', 'aria-pressed': String(st.states.has(id)) }, STATE_LABEL[id], h('b', null, String(n(id))));
      b.addEventListener('click', () => toggleState(id));
      return b;
    }), st.key ? (() => { const b = h('button', { type: 'button', class: 'chip on', 'aria-label': 'Clear the group filter' }, groupOf(st.group).label + ': ' + groupName(groupOf(st.group), st.key), ' ', ic('close')); b.addEventListener('click', () => { st.key = null; drawGroups(); drawWall(); }); return b; })() : null);
  }
  function drawGroups() {
    const g = groupOf(st.group);
    if (g.id === 'ad') { swap(groupsEl); return; }
    const rows = groupRows(data[g.rollup]);
    if (!rows.length) { swap(groupsEl, h('p', { class: 'ww-note' }, 'No ' + g.label.toLowerCase() + ' rollup in this read.')); return; }
    const head = h('div', { class: 'ww-g head', 'aria-hidden': 'true' }, h('span', null, g.label + ' (sales ads)'), h('span', null, 'Share of spend over share of sales'), h('span', { class: 'v' }, 'ROAS'), h('span', { class: 'v cpa' }, 'Cost per sale'));
    swap(groupsEl, head, rows.map(r => {
      const b = h('button', { type: 'button', class: 'ww-g' + (r.small ? ' small' : ''), 'aria-pressed': String(st.key === r.key) },
        h('span', { class: 'n' }, h('b', null, groupName(g, r.key)), h('small', null, `${r.ads} ${r.ads === 1 ? 'ad' : 'ads'}, ${fmtValue(r.purchases, 'count')} sales${r.small ? ', small sample' : ''}`)),
        h('span', { class: 'pair' },
          h('span', null, 'Spend', hbar({ value: r.spendShare || 0, max: 1, kind: 'part' }), h('em', null, pctText(r.spendShare))),
          h('span', null, 'Sales', hbar({ value: r.salesShare || 0, max: 1 }), h('em', null, pctText(r.salesShare)))),
        h('span', { class: 'v' }, r.roas == null ? NONE : fmtValue(r.roas, 'ratio')),
        h('span', { class: 'v cpa' }, r.cpa == null ? NONE : money(r.cpa, { cur })));
      b.addEventListener('click', () => { st.key = st.key === r.key ? null : r.key; st.all = false; drawGroups(); drawWall(); });
      return b;
    }));
  }
  function drawWall() {
    drawChips();
    if (!ads.length) { swap(wallEl, empty({ title: 'No ads spent in ' + win.dates, text: 'Pick a longer range at the top to see more ads.', icon: 'image' })); swap(moreEl); return; }
    const list = sortAds(filterAds(ads, { states: [...st.states], fading: st.fading, group: st.key ? { by: st.group, key: st.key } : null, goals }), st.sort);
    if (!list.length) { swap(wallEl, empty({ title: 'No ads match', text: 'Clear a filter to see more ads.', icon: 'filter' })); swap(moreEl); return; }
    if (st.view === 'table') {
      const t = dataTable({ id: 'creative.whatworks.ads', label: 'Ads', currency: cur, views: false, rows: list, onRow: openAd, columns: [
        { id: 'name', label: 'Ad', format: 'text', pinned: true, sortable: false, cell: r => h('span', null, r.name) },
        { id: 'goal', label: 'Goal', format: 'text', value: r => { const s = goalState(r, goals); return s ? STATE_LABEL[s] : null; } },
        { id: 'spend', label: 'Spend', format: 'money', source: 'meta' },
        { id: 'purchases', label: 'Sales', format: 'count', source: line.logo },
        { id: 'roas', label: 'ROAS', format: 'ratio', source: line.logo },
        { id: 'cpa', label: 'Cost per sale', format: 'money', source: line.logo },
        { id: 'ctr', label: 'CTR', format: 'pct', source: 'meta' },
        { id: 'frequency', label: 'Frequency', format: 'ratio', source: 'meta', defaultShown: false },
        { id: 'age', label: 'Days live', format: 'count' },
        { id: 'setShare', label: 'Share of set', format: 'pct' },
      ] });
      swap(wallEl, t.el || t); swap(moreEl);
      return;
    }
    const n = firstRows(wallEl.clientWidth || (root.clientWidth || 1000), { phone: phone() });
    const shown = st.all ? list : list.slice(0, n);
    /* a lead ad buys leads: no sales goal colors its card; every other card colors by the same measure as the chips */
    swap(wallEl, h('div', { class: 'adgrid' }, shown.map(a => adCard(a, { onOpen: openAd, mode: 'data', goal: a.obj === 'leads' ? null : goalForCard, metrics: ['spend', 'roas', 'cpa'] }))));
    if (list.length > shown.length) {
      const b = h('button', { type: 'button', class: 'btn secondary sm' }, 'Show all ' + (tiles.capped && !st.key && !st.states.size ? '400+' : list.length) + ' ads');
      b.addEventListener('click', () => { st.all = true; drawWall(); });
      swap(moreEl, b);
    } else swap(moreEl);
    /* a chip, a sort or Show all can bring ads past the first 60 on screen: read their thumbnails too */
    fillThumbs(shown);
  }

  /* thumbnails: the creative read has none; ask the ad creative read for the ads on screen, then draw them in.
     Never under a playing video: the redraw waits until it stops. */
  function fillThumbs(list) {
    const ids = list.filter(a => !a.thumb && !asked.has(a.id)).map(a => a.id);
    if (!ids.length) return;
    ids.forEach(id => asked.add(id));
    thumbsFor(ids).then(m => {
      if (!alive() || !m.size) return;
      m.forEach((t, id) => thumbs.set(id, t));
      if (!applyThumbs(ads, m)) return;
      const paint = () => { if (!alive()) return; if (playing()) { setTimeout(paint, 1000); return; } drawWall(); drawFadeTile(); drawFading(); };
      paint();
    });
  }

  /* 4. fading */
  const fadeEl = h('div', null, skeleton('row', 3));
  const fadeHead = V7 ? h('h2', null, 'Fatigue watch', h('small', null, 'Checking every ad with $50 or more spent')) : h('h2', null, 'Fading ads', h('small', null, 'Checking the ' + FADE_MAX + ' biggest ads'));
  const pctText2 = v => (v == null ? NONE : pct(v, { digits: 2 }));
  function drawFading() {
    if (V7) {
      if (!st.watchRows) return;
      swap(fadeHead, 'Fatigue watch', h('small', null, `Every ad with ${money(st.watchMin, { cur })} or more spent in ${win.dates}. CTR and frequency, last 7 days to ${win.to ? day(win.to) : 'today'} vs the 7 before.`));
      drawWatch(fadeEl, st, { ads, goals, cur, win, onOpen: openAd, retry: refresh, onChange: what => {
        if (what === 'min') saveSetting(WMIN, String(st.watchMin));
        if (what === 'sort') saveSetting(WSORT, st.watchSort);
        drawFadeTile(); drawFading(); drawChips();
      } });
      return;
    }
    if (!st.fadeRows) return;
    const rows = st.fadeRows;
    const s = fadingSummary(rows, ads, goals);
    const failed = rows.filter(r => r.failed).length, few = rows.filter(r => r.state === 'few').length;
    swap(fadeHead, 'Fading ads', h('small', null, s.picked ? `${s.checked} of the ${s.picked} biggest ads aged 8 days or more checked. Last 7 days to ${win.to ? day(win.to) : 'today'} vs the 7 before.` : 'No ad has run 8 days or more in this range.'));
    const list = rows.filter(r => r.state === 'fading' || r.state === 'close').sort((a, b) => (a.state === b.state ? b.ad.spend - a.ad.spend : a.state === 'fading' ? -1 : 1));
    const note = [few ? `${few} with too few days in the last 14` : null, failed ? `${failed} could not be read` : null].filter(Boolean).join(', ');
    if (!list.length) {
      swap(fadeEl, h('p', { class: 'ww-note' }, s.n == null ? s.note + (note ? ': ' + note : '') + '.' : 'None of the checked ads is fading: CTR is not down 10% or more with frequency up.' + (note ? ' ' + note + '.' : '')));
      return;
    }
    const f2 = v => (v == null ? NONE : (+v).toFixed(2));
    const ch = v => (v == null ? '' : ` (${v >= 0 ? 'up' : 'down'} ${Math.round(Math.abs(v) * 100)}%)`);
    const table = h('div', { class: 'ww-tbl ww-fade' }, h('table', null,
      h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Ad'), h('th', { scope: 'col' }, 'State'), h('th', { scope: 'col' }, 'Days live'), h('th', { scope: 'col' }, 'Share of set'), h('th', { scope: 'col' }, 'CTR'), h('th', { scope: 'col' }, 'Frequency'), h('th', { scope: 'col' }, 'Spend'))),
      h('tbody', null, list.map(r => {
        const a = r.ad, f = r.read;
        const name = h('button', { type: 'button', class: 'ww-ad' }, a.thumb ? h('img', { src: a.thumb, alt: '', loading: 'lazy' }) : h('span', { class: 'ph', 'aria-hidden': 'true' }), h('span', null, a.name));
        name.addEventListener('click', () => openAd(a));
        return h('tr', null, h('td', null, name), h('td', null, pill(r.state === 'fading' ? 'bad' : 'quiet', STATE_LABEL[r.state])), h('td', null, a.age == null ? NONE : String(Math.round(a.age))),
          h('td', null, pctText(a.setShare)),
          h('td', null, `${pctText2(f.ctrBefore)} to ${pctText2(f.ctrAfter)}`, h('span', { class: f.ctr < 0 ? 'dn' : '' }, ch(f.ctr))),
          h('td', null, `${f2(f.freqBefore)} to ${f2(f.freqAfter)}`, ch(f.frequency)),
          h('td', null, money(a.spend, { cur })));
      }))));
    swap(fadeEl, table, note ? h('p', { class: 'ww-note' }, note + '.') : null);
  }

  /* 5. when ads tire here */
  const cols = tireColumns(data.fatigue);
  const cross = crossesAt(cols, goals.cpa);
  const tire = cols.some(c => c.value != null) ? h('section', { class: 'ww-sec' },
    h('h2', null, 'When ads tire here', h('small', null, 'Cost per sale by days since an ad first spent, ' + win.dates)),
    h('div', { class: 'ww-chart' },
      barChart({ series: cols.map(c => ({ label: c.label, value: c.value })), format: 'money', height: 220, name: 'Cost per sale', goal: goals.cpa != null ? { value: goals.cpa, name: goals.cpaName || 'Goal' } : null }),
      h('div', { class: 'ww-under' }, cols.map(c => h('span', { class: c.small ? 'small' : '' }, `${c.ads} ${c.ads === 1 ? 'ad' : 'ads'}, ${money(c.spend, { cur, compact: true })}${c.small ? ', small sample' : ''}`)))),
    h('p', { class: 'ww-note' }, cross ? 'Cost per sale crosses the goal in ' + cross + '.' : goals.cpa != null ? 'No age bucket with enough sales is over the goal.' : 'No cost per sale goal set, so no goal line.')) : null;

  /* 6. new ads by week */
  const wk = weekColumns(data.weeks);
  const weeks = wk.length ? h('section', { class: 'ww-sec' },
    h('h2', null, 'New ads by week', h('small', null, 'Ads that first spent each week, last 12 weeks')),
    h('div', { class: 'ww-chart' }, barChart({ series: wk.map(w => ({ date: w.date, value: w.launched })), format: 'count', height: 200, name: 'New ads' }))) : null;

  swap(root, top, tilesEl,
    h('section', { class: 'ww-sec' }, h('h2', null, 'Ads', h('small', null, win.dates)), toolsEl, chipsEl, groupsEl, wallEl, moreEl),
    ads.length ? h('section', { class: 'ww-sec' }, fadeHead, fadeEl) : null,
    tire, weeks);
  drawTiles(); drawTools(); drawGroups(); drawWall();
  fillThumbs(sortAds(ads, 'spend').slice(0, THUMBS_FIRST));
  /* a redraw shows the last fading rows at once; the new reads replace them when they land */
  if (st.fadeRows || st.watchRows) { drawFadeTile(); drawFading(); }

  /* the fading check: after the page is up, 3 reads at a time; a Refresh reads the days fresh and this run's
     remaining reads stop when a newer run starts */
  /* the new look: every ad with $50+ spend, 50 a read, 2 reads at a time; each batch draws as it lands (one frame) */
  if (ads.length && V7) {
    /* a timer, not requestAnimationFrame: a hidden tab or pane never runs a frame, and a frame that never ran held
       every later draw back, so the watch list stayed on "Checking" (2026-12-02, Lucky) */
    const paint = paintLater(rows => {
      st.watchRows = rows;
      st.fading = new Set(rows.filter(r => r.state === 'fading').map(r => r.ad.id));
    }, () => { if (alive()) { drawFadeTile(); drawFading(); drawChips(); } });
    watchFor(brand, ads, { to: today, fresh, alive, onRows: paint }).then(rows => { if (alive()) paint(rows); },
      () => { if (alive()) { st.watchRows = null; swap(fadeEl, h('p', { class: 'ww-note' }, 'Could not read the days, so no ad is called fading.')); swap(fadeTile, h('span', null, 'Ads fading'), h('b', null, DASH), h('small', null, 'Could not read the days')); } });
  } else if (ads.length) {
    fadingFor(brand, ads, model, { to: today, fresh, alive }).then(rows => {
      if (!alive()) return;
      st.fadeRows = rows;
      st.fading = new Set(rows.filter(r => r.state === 'fading').map(r => r.ad.id));
      drawFadeTile(); drawFading(); drawChips();
    }, () => { if (alive()) { st.fadeRows = null; swap(fadeEl, h('p', { class: 'ww-note' }, 'Could not read the days, so fading is not shown.')); swap(fadeTile, h('span', null, 'Ads fading'), h('b', null, DASH), h('small', null, 'Could not read the days')); } });
  }
  /* a link with ?panel=ad-<id> opens that ad over the wall */
  if (!panelOpen()) openFromAddress(k => { if (/^ad-/.test(k)) { const a = ads.find(x => x.id === k.slice(3)); if (a) openAd(a); } });
}

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const day = iso => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || ''); return m ? MON[+m[2] - 1] + ' ' + +m[3] : String(iso || ''); };
