/* Creative > What works. "Which ads and ideas meet goal here, and which are tiring?" Meta only, read only.
   1. Four tiles: Ads that spent; Spend on ads meeting goal (Meeting goal / Under goal / Too early, each part filters
      the wall); Spend on ads under 14 days old (12 week line); Ads fading.
   2. The ad wall (kit adCard), three rows then "Show all N ads"; state chips, sort, Wall / Table.
   3. Group by Ad / Angle / Format / Type: the worker's rollups, share of spend over share of sales; a row filters the wall.
   4. Fading: the 12 biggest ads aged 8+ days, one day read each (3 at a time), last 7 days vs the 7 before.
   5. When ads tire here: cost per sale by age, with the goal line.  6. New ads by week, 12 weeks.
   A card opens the Ads page's ad sheet (pages/ads/detail.js openAdPanel, ?panel=ad-<id>) over the wall.
   Reads: pages/creative/ww/reads.js (GET only). No writes, no write.js import. No load(): the page reads inside
   render with a ticket (as production.js), so a newer saved read never redraws under an open sheet. */

import { h, swap, ic, addStyles, empty, skeleton, errorState, staleStamp, srcIcon, segmented, select, sparkline, barChart, adCard, dataTable, hbar, pill, openFromAddress } from '../../kit.js';
import { fmtValue, money, pct, NONE } from '../../fmt.js';
import { settingNow, saveSetting } from '../../data.js';
import { localDate } from '../../window.js';
import { openAdPanel } from '../ads/detail.js';
import { creativeFor, goalsFor, fadingFor } from './ww/reads.js';
import { tileModel, goalState, STATES, STATE_LABEL, groupRows, groupOf, groupName, GROUPS, keyOf, SORTS, sortAds, filterAds, firstRows,
  fadingSummary, sourceLine, modelFor, tireColumns, crossesAt, weekColumns, hasGoal, DASH, FADE_MAX } from './ww/model.js';
import { CSS } from './ww/styles.js';

const VIEW = 'whatworks.view', SORT = 'whatworks.sort';
let ALIVE = false, TICKET = 0;
const phone = () => typeof innerWidth !== 'undefined' && innerWidth < 768;
const pctText = v => (v == null ? DASH : pct(v));

export default {
  title: 'What works',
  controls: ['range', 'compare', 'attribution'],
  render(el, ctx) {
    addStyles('ww-css', CSS);
    const my = ++TICKET;
    ALIVE = true;
    const root = h('div', { class: 'ww' }, skeleton('tile', 4), skeleton('row', 6));
    swap(el, root);
    if (!ctx.brand) {
      swap(root, empty({ title: 'Pick a brand', text: "What works shows one brand's ads. Pick a brand at the top.", icon: 'image' }));
      return;
    }
    const model = modelFor(ctx.attribution, ctx.brand);
    const go = fresh => Promise.all([creativeFor(ctx.brand, ctx.win, model, { fresh }), goalsFor(ctx.brand)]).then(([data, goals]) => {
      if (my !== TICKET || !ALIVE) return;
      if (data.state === 'error') { fail(new Error(data.stateNote)); return; }
      draw(root, ctx, { data, goals, model, refresh: () => { swap(root, skeleton('tile', 4), skeleton('row', 6)); go(true); } });
    }, fail);
    const fail = e => {
      if (my !== TICKET || !ALIVE) return;
      swap(root, errorState({ title: 'Could not load What works', text: (e && e.message) || 'Check the connection and try again.', onRetry: () => this.render(el, ctx) }));
    };
    go(false);
  },
  cleanup() { ALIVE = false; TICKET++; },
};

function draw(root, ctx, { data, goals, model, refresh }) {
  const brand = ctx.brand, win = ctx.win, cur = brand.currency;
  const ads = data.ads.filter(a => a.spend != null && a.spend > 0);
  const tiles = tileModel({ state: data.state, ads }, goals);
  const st = { states: new Set(), group: 'ad', key: null, sort: settingNow(SORT, 'spend'), view: settingNow(VIEW, 'wall'), all: false, fading: null, fadeRows: null };
  const today = win.to || localDate(brand.tz);
  const line = sourceLine(model);

  const openAd = ad => {
    const siblings = ads.filter(a => a.adsetId && a.adsetId === ad.adsetId);
    const setSpend = ad.adset && ad.adset.spend != null ? ad.adset.spend : siblings.reduce((t, a) => t + (a.spend || 0), 0);
    const adset = ad.adsetId ? { id: ad.adsetId, name: (ad.adset && ad.adset.name) || ad.adsetName || 'Ad set', spend: setSpend, roas: ad.adset ? ad.adset.roas : null } : null;
    openAdPanel({ ad, adset, campaign: ad.campaign ? { name: ad.campaign } : null, siblings, goal: goals.roas, goalCost: goals.cpa, brand, win, model, onOpen: openAd });
  };

  /* head: who counts what, and how old the read is */
  const top = h('div', { class: 'ww-top' }, h('span', { class: 'ww-src' }, srcIcon(line.logo, { size: 14 }), h('span', null, line.text)), h('span', { class: 'sp' }),
    staleStamp({ asOf: data.asOf, onRefresh: refresh }));

  /* 1. tiles */
  const tilesEl = h('div', { class: 'ww-tiles', role: 'group', 'aria-label': 'Creative health' });
  const fadeTile = h('div', { class: 'ww-tile' }, h('span', null, 'Ads fading'), h('b', null, ads.length ? '…' : DASH), h('small', null, ads.length ? 'Checking the biggest ads' : 'No ads spent in ' + win.dates));
  function drawTiles() {
    const t1 = h('div', { class: 'ww-tile' }, h('span', null, 'Ads that spent'), h('b', null, tiles.count == null ? DASH : String(tiles.count)), h('small', null, win.dates));
    const split = tiles.split;
    const parts = split ? split.parts.filter(p => p.spend > 0) : [];
    const bar = parts.length ? h('div', { class: 'ww-split', role: 'group', 'aria-label': 'Spend by goal state' }, parts.map(p => {
      const b = h('button', { type: 'button', class: p.id, style: { flex: String(p.spend) }, 'aria-pressed': String(st.states.has(p.id)), 'aria-label': `${p.label}: ${p.pct}% of spend, ${p.n} ads. Shows only these ads.`, title: `${p.label}: ${p.pct}%` });
      b.addEventListener('click', () => toggleState(p.id));
      return b;
    })) : null;
    const t2 = h('div', { class: 'ww-tile' }, h('span', null, 'Spend on ads meeting goal'),
      h('b', null, tiles.state !== 'ok' ? DASH : tiles.noGoal ? DASH : pctText(tiles.meeting)),
      tiles.noGoal && tiles.state === 'ok' ? h('small', null, 'No goal set for Meta') : bar,
      parts.length ? h('div', { class: 'ww-keys' }, parts.map(p => h('span', null, h('i', { class: p.id }), `${p.label} ${p.pct}%`))) : null,
      !tiles.noGoal && goals.cpaName ? h('small', null, goals.cpaName + (goals.roasName ? ' or ' + goals.roasName : '')) : !tiles.noGoal && goals.roasName ? h('small', null, goals.roasName) : null);
    const wk = weekColumns(data.weeks);
    const t3 = h('div', { class: 'ww-tile' }, h('span', null, 'Spend on ads under 14 days old'), h('b', null, pctText(tiles.state === 'ok' ? tiles.fresh : null)),
      wk.some(w => w.fresh != null) ? sparkline(wk.map(w => w.fresh), { width: 160, height: 28, label: 'Share of spend on new ads, last 12 weeks' }) : null,
      h('small', null, wk.length ? '12 weeks' : win.dates));
    swap(tilesEl, t1, t2, t3, fadeTile);
  }
  function drawFadeTile() {
    if (!st.fadeRows) return;
    const s = fadingSummary(st.fadeRows, ads, goals);
    const shown = st.fadeRows.filter(r => r.state === 'fading').slice(0, 4);
    swap(fadeTile, h('span', null, 'Ads fading'), h('b', null, String(s.n)),
      s.n ? h('small', null, 'holding ' + pctText(s.share) + ' of spend') : h('small', null, 'None of the ' + st.fadeRows.length + ' biggest ads'),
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
    const head = h('div', { class: 'ww-g head', 'aria-hidden': 'true' }, h('span', null, g.label), h('span', null, 'Share of spend over share of sales'), h('span', { class: 'v' }, 'ROAS'), h('span', { class: 'v cpa' }, 'Cost per sale'));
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
    /* a lead ad buys leads: no sales goal colors its card */
    const cardGoal = goals.cpa != null ? { measure: 'cpa', value: goals.cpa } : goals.roas != null ? { measure: 'roas', value: goals.roas } : null;
    swap(wallEl, h('div', { class: 'adgrid' }, shown.map(a => adCard(a, { onOpen: openAd, mode: 'data', goal: a.obj === 'leads' ? null : cardGoal, metrics: ['spend', 'roas', 'cpa'] }))));
    if (list.length > shown.length) {
      const b = h('button', { type: 'button', class: 'btn secondary sm' }, 'Show all ' + list.length + ' ads');
      b.addEventListener('click', () => { st.all = true; drawWall(); });
      swap(moreEl, b);
    } else swap(moreEl);
  }

  /* 4. fading */
  const fadeEl = h('div', null, skeleton('row', 3));
  const fadeHead = h('h2', null, 'Fading ads', h('small', null, 'Checking the ' + FADE_MAX + ' biggest ads'));
  function drawFading() {
    const rows = st.fadeRows || [];
    const checked = rows.length, failed = rows.filter(r => r.failed).length, few = rows.filter(r => r.state === 'few').length;
    swap(fadeHead, 'Fading ads', h('small', null, checked ? `Checked the ${checked} biggest ads aged 8 days or more. Last 7 days vs the 7 before.` : 'No ad has run 8 days or more in this range.'));
    const list = rows.filter(r => r.state === 'fading' || r.state === 'close').sort((a, b) => (a.state === b.state ? b.ad.spend - a.ad.spend : a.state === 'fading' ? -1 : 1));
    const note = [few ? `${few} with under 14 days of rows` : null, failed ? `${failed} could not be read` : null].filter(Boolean).join(', ');
    if (!list.length) { swap(fadeEl, h('p', { class: 'ww-note' }, checked ? 'None of them is fading: CTR is not down 10% or more with frequency up.' + (note ? ' ' + note + '.' : '') : '')); return; }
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
  const pctText2 = v => (v == null ? NONE : pct(v, { digits: 2 }));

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

  /* the fading check: after the page is up, 3 reads at a time */
  if (ads.length) {
    const my = TICKET;
    fadingFor(brand, ads, model, { to: today }).then(rows => {
      if (my !== TICKET || !ALIVE) return;
      st.fadeRows = rows;
      st.fading = new Set(rows.filter(r => r.state === 'fading').map(r => r.ad.id));
      drawFadeTile(); drawFading(); drawChips();
    }, () => { if (my === TICKET && ALIVE) swap(fadeEl, h('p', { class: 'ww-note' }, 'The day reads did not load, so fading is not shown.')); });
  }
  /* a link with ?panel=ad-<id> opens that ad over the wall */
  openFromAddress(k => { if (/^ad-/.test(k)) { const a = ads.find(x => x.id === k.slice(3)); if (a) openAd(a); } });
}
