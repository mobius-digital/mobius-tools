/* Creative > What works on the v7 design system (profit/DESIGN.md 5i), behind the look switch (look.js isV7, ?v7=1).
   what-works.js hands off here only in the new look; the old look never loads this file. Same reads as the old page.

   The page's question: which ads are making money right now, and which are wearing out?
   Its job: keep the winners running, ask for new versions of the tiring ones, turn an ad off where you read it.
   Every ad platform (2026-12-10): a chip row (All, Meta, Google, TikTok...; ?platform=) and Tiles or List (the list is
   one table, cells shaded by rank). Google's 20 biggest ads and asset groups sit beside Meta's with Triple Whale's
   credit per ad (no pictures: a tile shows the ad's type and first headline); TikTok is read by campaign, so its chip
   shows a note and its campaigns on spend and clicks. The goal chips and the fatigue watch stay Meta's.

   Top to bottom (card size follows the data):
     1. The question line, then one row of tiles: spend on ads meeting goal, ads wearing out, spend on new ads (with
        its 12 week line), ads that spent. Each opens its pop-up.
     2. The ads (wide): the wall of real pictures, biggest spend first; a video plays in place; each card says its goal
        state in words, its two numbers by the brand's goal measure and how much of its ad set it carries. Chips filter
        (the address keeps them, ?show=meeting,under), sort, Show all. A card opens the ad's sheet: the ad, its numbers,
        then its AD SET (the ad set first rule: the set's scorecard and its other ads), then Pause or Turn on (v7-write.js
        metaSwitch: meta.check then meta.write, the Change Log with Undo in the toast; a house rule opens the full sheet)
        and Make a new version (a Production card through prod.create and prod.save, the board's own New card writes).
     3. Wearing out (wide, a table of 5 columns): every ad with $50 or more spent, CTR and frequency last 7 days against
        the 7 before; the words are Refresh, never Cut (above goal, or the main ad of a working set: keep it running). Refresh is a
        button: it opens Make a new version for that ad.
     4. Paired cards: what wins by angle, format or type (ranked bars, share of spend against share of sales), and when
        ads tire here (cost per sale by age, the goal in the answer).
   Attribution: sales, ROAS, cost per sale are the picked model (Triple Whale unless the brand has none); spend, CTR and
   frequency are Meta's own. Sample mode: pictures from pages/_sample/ads, writes to the sample writer only. */

import { h, ic } from '../../kit/v7-dom.js';
import { numText } from '../../kit/number.js';
import { keepFocus, card, tile, stateChip, btn, sheet7, table7, adSetRow, adTile, adWall, pageAsk, rankBars, barChart, withTable, seg, chip, select7, spark, metricPop, statGrid, stateBox, skeleton7, srcBadge } from '../../kit/v7.js';
import { videoPlayer } from '../../kit/admedia.js';
import { isSample, settingNow, saveSetting } from '../../data.js';
import { setWriter } from '../../write.js';
import { localDate, adRowsWindow } from '../../window.js';
import { headSource, headAsOf, SHELF } from '../../heads.js';
import { adCreatives } from '../../metrics.js';
import { openAdPanel } from '../ads/detail.js';
import { metaSwitch } from '../ads/v7-write.js';
import { applyEdit } from '../ads/edit-model.js';
import { controlsFor } from '../ads/v7-model.js';
import { sampleWrite, sampleObjects } from '../ads/write-sample.js';
import { sampleWrite as sampleProdWrite } from './sample.js';
import { canWrite as canMakeCards } from './model.js';
import { openNewCard } from './newcard7.js';
import { creativeFor, goalsFor, watchFor, aovOf } from './ww/reads.js';
import { watchSummary, verdict, sortWatch, paintLater, WATCH_MIN } from './ww/watch.js';
import { tileModel, goalState, bestAd, wallCounts, isOff, STATE_LABEL, groupRows, groupOf, groupName, GROUPS, SORTS, sortAds, filterAds, modelFor, sourceLine, tireColumns, crossesAt, weekColumns, hasGoal, goalWords, freshNow, applyThumbs } from './ww/model.js';
import { sampleThumb } from './ww/sample.js';
import { addStyles } from '../../kit.js';
import { WW7_CSS } from './ww7-css.js';
/* every ad platform (Hiro game plan step 4, 2026-12-10): the platform chips, Google's ads beside Meta's, TikTok's note */
import { googleFor, tiktokFor, paidFor, connected, uncreditedText } from './all/reads.js';
import { metaRow, platformList, noAdsWhy, platformOf, WHY } from './all/model.js';
import { platformChips, note as cxNote, adsTable, cxStyles, mark } from './all/view.js';

const SORT = 'whatworks.sort', VIEW7 = 'whatworks.view7';
const smooth = () => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth');
let ALIVE = false, TICKET = 0;

/* ---------- formats (the one number rule) ---------- */
const okN = v => v != null && v !== '' && isFinite(+v);
const money = v => (!okN(v) ? 'No data' : numText(+v, 'money').replace(/\.00$/, ''));
const cents = v => (!okN(v) ? 'No data' : numText(+v, 'money_precise'));
const ratio = v => (!okN(v) ? 'No data' : numText(+v, 'ratio'));
const count = v => (!okN(v) ? 'No data' : Math.round(+v).toLocaleString('en-US'));
const pct = (v, d) => (!okN(v) ? 'No data' : (+v * 100).toFixed(d != null ? d : +v < 0.1 ? 1 : 0) + '%');
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const md = d => (d ? MON[+d.slice(5, 7) - 1] + ' ' + +d.slice(8, 10) : '');
const winText = w => (!w ? '' : w.forToday ? 'Yesterday' : !w.label || w.label === w.dates ? w.dates || '' : w.label);
const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many || one + 's');
/* Wearing out is a watch state, not a verdict: neutral. Red is for under goal only (audit 2026-12-06). */
const TONE = { meeting: 'good', under: 'bad', early: null, fading: null };
const WORDS = { meeting: 'Meeting goal', under: 'Under goal', early: 'Too early to judge', fading: 'Fatigued', other: 'No goal (lead ads)' };

/** A number against its goal: an arrow and a word with the color, never color alone. */
function goalCell(text, tone, low) {
  if (!tone) return text;
  const good = tone === 'good', up = good !== !!low;
  return h('span', { class: 'l7-gc l7-t-' + tone }, ic(up ? 'arrow-up' : 'arrow-down'), text, h('span', { class: 'l7-sr' }, good ? (low ? ', under goal' : ', above goal') : (low ? ', over goal' : ', under goal')));
}
const toneOf = (v, goal, low) => (!okN(v) || !okN(goal) ? null : low ? (+v <= +goal ? 'good' : 'bad') : (+v >= +goal ? 'good' : 'bad'));

/* ---------- the page ---------- */
export function renderWhatWorks7(el, ctx) { run(el, ctx, false); }
/* Open an ad by id on the page already on screen (All ads' By theme part links here; same address, so no re-render) */
let OPEN_AD = null;
if (typeof window !== 'undefined' && window.addEventListener) window.addEventListener('lx:open-ad', e => { if (OPEN_AD) OPEN_AD(String(e.detail)); });
export function cleanupWhatWorks7() { OPEN_AD = null; ALIVE = false; TICKET++; if (isSample()) setWriter(null); }

function run(el, ctx, fresh) {
  addStyles('ww7-css', WW7_CSS);
  const my = ++TICKET;
  ALIVE = true;
  const alive = () => my === TICKET && ALIVE;
  const root = h('div', { class: 'l7 l7-ww' });
  if (!el.querySelector('.l7-ww') || fresh) el.replaceChildren(root, skeleton7('tiles'), skeleton7('bars'));
  if (!ctx.brand) { el.replaceChildren(h('div', { class: 'l7' }, stateBox({ kind: 'empty', title: 'Pick a brand', text: 'What works shows one brand’s ads. Pick a brand at the top.' }))); return; }
  const model = modelFor(ctx.attribution, ctx.brand);
  const fail = e => { if (alive()) el.replaceChildren(h('div', { class: 'l7' }, stateBox({ kind: 'error', title: 'What works did not load', text: (e && e.message) || 'Check the connection and try again.', action: 'Try again', onAction: () => run(el, ctx, true) }))); };
  const rowsWin = adRowsWindow(ctx.win);
  creativeFor(ctx.brand, rowsWin, model, { fresh, watch: true }).then(async data => {
    if (!alive()) return;
    if (data.state === 'error') { fail(new Error(data.stateNote)); return; }
    data.win = rowsWin;
    const goals = await goalsFor(ctx.brand, { aov: aovOf(data.ads) });
    if (!alive()) return;
    new Page(el, ctx, { data, goals, model, fresh, alive, refresh: () => run(el, ctx, true) }).draw();
  }).catch(fail);
}

class Page {
  constructor(el, ctx, o) {
    Object.assign(this, o);
    this.el = el; this.ctx = ctx; this.b = ctx.brand; this.win = o.data.win || ctx.win;
    this.ads = o.data.ads.filter(a => okN(a.spend) && +a.spend > 0);
    if (isSample()) this.ads.forEach((a, i) => { const s = sampleThumb(a, i); if (!a.thumb) a.thumb = s.thumb; if (s.videoUrl && !a.videoUrl) a.videoUrl = s.videoUrl; if (s.mediaType && !a.mediaType) a.mediaType = s.mediaType; if (s.duration && !a.duration) a.duration = s.duration; });
    this.line = sourceLine(o.model);
    const q = new URLSearchParams(location.search);
    this.st = { states: new Set((q.get('show') || '').split(',').filter(x => x in WORDS)), sort: settingNow(SORT, 'spend'), all: false, group: 'angle', watch: null, fading: new Set(),
      platform: q.get('platform') || 'all', view: settingNow(VIEW7, 'tiles') === 'list' ? 'list' : 'tiles' };
    this.other = { loaded: false, platforms: [], google: { state: 'none', rows: [] }, tiktok: { state: 'none', rows: [] } };
    this.controls = controlsFor(ctx.session, this.b, { failed: false });
    this.makeCards = canMakeCards(ctx.session);
    this.rows = treeOf(this.ads);
    this.editOpts = { brand: this.b, rows: this.rows, win: this.win, model: o.model, goal: o.goals.roas, goalCost: o.goals.cpa, onDone: e => this.landed(e), onUndo: e => this.landed(e) };
  }

  draw() {
    const src = [headSource({ id: this.line.logo || 'meta', name: 'Ad rows (' + this.line.text + ')', asOf: this.data.asOf, error: null, shelf: SHELF.nightly })];
    this.ctx.setHead({ asOf: headAsOf(src), sources: src });
    /* the sample world sends nothing: Meta writes go to the ads sample writer, a new card to the production one */
    if (isSample()) { setWriter((name, body, spec) => (String(name).startsWith('prod.') ? sampleProdWrite(name, body, spec) : sampleWrite(name, body, spec))); sampleObjects(this.rows); }
    this.wallCard = this.wall();
    this.watchCard = this.ads.length ? this.watch() : null;
    this.tilesRow = h('div', { class: 'l7-krow', role: 'group', 'aria-label': 'Creative health' });
    const root = h('div', { class: 'l7 l7-ww' }, this.ask(), this.tilesRow, this.wallCard, this.watchCard,
      this.ads.length ? h('div', { class: 'l7-pair' }, this.groupCard(), this.tireCard()) : null);
    this.el.replaceChildren(root);
    this.drawTiles();
    this.drawWall();
    this.fillPictures(sortAds(this.ads, 'spend').slice(0, 60));
    this.startWatch();
    this.loadOther();
    /* ?ad=<id> opens that ad's sheet (a link from a call, a Slack note or a screenshot run) */
    const want = new URLSearchParams(location.search).get('ad');
    const hit = want && this.ads.find(a => String(a.id) === want);
    if (hit) this.openAd(hit);
    OPEN_AD = id => { if (!this.alive()) return; const a = this.ads.find(x => String(x.id) === id); if (a) this.openAd(a); };
  }

  ask() {
    /* the question only (shared fault 7: no explainer under it); Meta only, the badges say whose numbers */
    return pageAsk({ q: 'Which ads make money, and which are fatigued?',
      src: [srcBadge('meta'), connected(this.b, 'google') ? srcBadge('google') : null, srcBadge(this.line.logo === 'triple_whale' ? 'tw' : null)].filter(Boolean) });
  }
  credit() { return this.line.logo === 'triple_whale' ? 'Triple Whale' : this.line.logo === 'meta' ? 'Meta’s own count' : 'our own tracking'; }

  /* ---------- 1. tiles ---------- */
  drawTiles() {
    const t = tileModel({ state: this.data.state, ads: this.data.ads }, this.goals);
    const split = t.split, meet = split && split.total > 0 ? split.parts.find(p => p.id === 'meeting') : null;
    const wk = weekColumns(this.data.weeks);
    const freshV = freshNow(this.data.weeks);
    const w = this.st.watch ? watchSummary(this.st.watch, this.ads, WATCH_MIN) : null;
    const total = this.ads.reduce((s, a) => s + (+a.spend || 0), 0);
    /* each tile: label, number, one line (audit 2026-12-06). What a tile means sits in its pop-up or its title. */
    const one = t => h('div', { class: 'l7-wn l7-ww-one' }, t);
    const tiles = [
      tile({ label: 'Spend on ads at goal', text: !hasGoal(this.goals) ? 'No goal' : meet ? meet.pct + '%' : '-',
        sub: one(!hasGoal(this.goals) ? (this.goals.notLoaded ? 'Goal not loaded' : 'Set a Meta goal in Brand settings') : meet ? money(meet.spend) + ' of ' + money(total) : 'No ad has met it yet'),
        onClick: () => this.splitPop(split, total) }),
      tile({ label: 'Fatigued ads', text: !w ? '…' : w.judged ? String(w.fading) : '-',
        sub: one(!w ? 'Checking ads with $50+ spend' : !w.done ? 'Checked ' + (w.read + w.failed) + ' of ' + w.watched : w.fading ? pct(w.share) + ' of spend' : 'None of ' + w.judged + ' checked'),
        onClick: () => this.watchCard && this.watchCard.scrollIntoView({ behavior: smooth(), block: 'start' }) }),
      tile({ label: 'Spend on new ads', text: okN(freshV) ? pct(freshV) : '-',
        sub: wk.some(x => x.fresh != null) ? spark({ points: wk.map(x => ({ label: 'Week of ' + md(x.date), value: x.fresh || 0 })), fmt: v => pct(v), label: 'Share of spend on new ads, 12 weeks' }) : one('No weeks yet'),
        onClick: () => this.weeksPop(wk) }),
      tile({ label: 'Ads with spend', text: t.count == null ? '-' : t.capped ? '400+' : String(t.count),
        sub: one(money(total) + ' spent' + (this.win.forToday ? ' yesterday' : '')), onClick: () => this.wallCard.scrollIntoView({ behavior: smooth(), block: 'start' }) }),
    ];
    const defs = [hasGoal(this.goals) ? 'Share of spend on ads meeting the goal (' + goalWords(this.goals) + '), ' + winText(this.win) + '. Open for the split.' : 'Set a Meta goal in Brand settings to judge the ads.',
      'CTR down 20% or more with frequency up, last 7 days against the 7 before. Ads with $50 or more spent.',
      'Share of spend on ads under 14 days old, last 7 days. The line is 12 weeks. Open for each week.',
      'Meta ads that spent in ' + winText(this.win) + '.'];
    tiles.forEach((x, i) => { x.title = defs[i]; });
    this.tilesRow.replaceChildren(...tiles);
  }
  splitPop(split, total) {
    const parts = split ? split.parts : [];
    metricPop({ title: 'Spend vs goal', value: total ? money(total) : '-', win: winText(this.win),
      rows: parts.map(p => ({ label: STATE_LABEL[p.id] || p.label, value: money(p.spend) + ' · ' + (p.pct != null ? p.pct + '%' : '-') + ' · ' + plural(p.n, 'ad') })),
      text: hasGoal(this.goals) ? 'Goal: ' + goalWords(this.goals) + '. An ad is too early until it has 3 days live and 2x the goal CPA spent.' : 'Set a Meta goal in Brand settings to judge the ads.' });
  }
  weeksPop(wk) {
    metricPop({ title: 'New ads by week', value: wk.length ? String(wk.reduce((s, x) => s + x.launched, 0)) : '-', win: 'Last 12 weeks',
      rows: wk.slice().reverse().map(x => ({ label: 'Week of ' + md(x.date), value: plural(x.launched, 'new ad') + (x.fresh != null ? ' · ' + pct(x.fresh) + ' of spend on new ads' : '') })),
      text: 'An ad is new for its first 14 days. Meta needs new ads to keep finding people. A week with none shows here first.' });
  }

  /* ---------- 2. the wall ---------- */
  wall() {
    this.wallBody = h('div', { class: 'l7-ww-wall' });
    this.wallTools = h('div', { class: 'l7-ww-tools' });
    this.wallMore = h('div', { class: 'l7-ww-more' });
    this.wallAns = h('p', { class: 'l7-ans' });
    this.platRow = h('div', { class: 'l7-ww-plat' });
    const c = card({ title: 'All ads', cls: 'l7-ww-wallcard', sub: 'Every ad that spent in these dates, its picture first, with what it spent and sold.' });
    c.append(this.platRow, this.wallAns, this.wallTools, this.wallBody, this.wallMore);
    return c;
  }
  stateOf(a) { return this.st.fading.has(a.id) ? 'fading' : goalState(a, this.goals); }
  drawWall() {
    cxStyles();
    this.drawPlat();
    if (this.st.platform !== 'all' && this.st.platform !== 'meta') { this.drawOther(this.st.platform); return; }
    const g = this.goals, ads = this.ads;
    /* one bucket per ad, so the chips add up to the total (audit 2026-12-06); fatigued is a mark on top, said as such */
    const c = wallCounts(ads, g);
    const n = id => (id === 'fading' ? this.st.fading.size : c[id] || 0);
    const best = bestAd(ads, g);
    this.bestId = best ? best.id : null;
    /* today has no ad rows until the nightly sync: the page reads yesterday then, and says so first (audit 2026-12-06) */
    const yday = this.win.forToday ? h('span', { class: 'l7-ww-yday' }, 'Yesterday’s ads (' + (this.win.dates || md(this.win.to)) + '): today’s ad rows land after the nightly sync. ') : null;
    const parts = hasGoal(g) ? [c.meeting + ' meet the goal', c.under + ' under', c.early + ' too early to judge', ...(c.other ? [c.other + ' with no goal (lead ads)'] : [])] : [];
    const text = !ads.length ? 'No Meta ad spent in ' + this.win.dates + '.'
      : !hasGoal(g) ? plural(ads.length, 'ad') + ' spent. Set a Meta goal in Brand settings to see which meet it.'
      : plural(ads.length, 'ad') + ': ' + parts.join(', ') + '.'
        + (best ? ' Best: ' + best.name + (isOff(best) ? ' (off now)' : '') + ', ' + this.bestLine(best) : c.meeting ? ' None has 3 sales on goal yet, so no best ad.' : '')
        + (this.st.fading.size ? ' ' + this.st.fading.size + ' of them are fatigued.' : '');
    this.wallAns.replaceChildren(...[yday, text + (this.st.platform === 'all' ? this.googleLine() : '')].filter(Boolean));
    const ids = [...(hasGoal(g) ? ['meeting', 'under', 'early', ...(c.other ? ['other'] : [])] : []), ...(this.st.fading.size ? ['fading'] : [])];
    const chips = ids.map(id => chip(id === 'fading' ? 'Fatigued (any of these)' : WORDS[id], { on: this.st.states.has(id), count: n(id), onClick: () => { this.st.states.has(id) ? this.st.states.delete(id) : this.st.states.add(id); this.st.all = false; this.keepAddress(); this.drawWall(); } }));
    const sort = select7({ value: this.st.sort, label: 'Sort by', options: SORTS.map(s => ({ value: s.value, label: 'Sort: ' + s.label })), onChange: v => { this.st.sort = v; saveSetting(SORT, v); this.drawWall(); } });
    const back = keepFocus(this.wallTools);
    this.wallTools.replaceChildren(h('div', { class: 'l7-ww-chips', role: 'group', 'aria-label': 'Show only' }, chips), h('div', { class: 'l7-ww-tr' }, sort.el, this.viewSeg()));
    back();
    if (!ads.length) { this.wallBody.replaceChildren(stateBox({ kind: 'empty', title: 'No ads spent in ' + this.win.dates, text: 'Pick a longer range at the top to see more ads.' })); this.wallMore.replaceChildren(); return; }
    const states = [...this.st.states];
    const list = sortAds(states.length ? ads.filter(a => states.some(s => (s === 'fading' ? this.st.fading.has(a.id) : s === 'other' ? !goalState(a, g) : goalState(a, g) === s))) : ads, this.st.sort);
    if (!list.length) { this.wallBody.replaceChildren(stateBox({ kind: 'filtered', title: 'No ads match', text: 'Clear a chip to see more ads.' })); this.wallMore.replaceChildren(); return; }
    /* two full rows of the grid at its current width (a phone shows two across, three rows) */
    const w = (this.wallBody.clientWidth || this.wallCard.clientWidth - 40 || 1000);
    const per = innerWidth < 768 ? 2 : Math.max(1, Math.floor((w + 16) / (200 + 16)));
    const first = per * (innerWidth < 768 ? 3 : 2);
    /* All: Google's ads join the Meta ads (only with no goal chip on: the goal chips judge Meta's goal) */
    const gRows = this.st.platform === 'all' && !states.length ? this.googleRows() : [];
    /* one list on the picked sort (no value last), Meta and Google mixed: each item carries the numbers the sorts read */
    const nums = x => ({ spend: x.spend, purchases: x.purchases, roas: x.roas, cpa: x.cpa, ctr: x.ctr, age: x.age });
    const items = gRows.length ? sortAds([...list.map(a => ({ meta: a, ...nums(a) })), ...gRows.map(r => ({ g: r, ...nums(r) }))], this.st.sort) : list.map(a => ({ meta: a }));
    if (this.st.view === 'list') {
      const rows = items.map(x => (x.meta ? metaRow(x.meta, this.model) : x.g));
      const cut = this.st.all ? rows : rows.slice(0, 25);
      this.wallBody.replaceChildren(adsTable(cut, { caption: 'Ads, ' + this.win.dates, sortKey: null, shadeRows: rows, onRow: r => (r.meta ? this.openAd(r.meta) : this.googleSheet(r)) }));
      this.wallMore.replaceChildren(...(rows.length > cut.length ? [btn('Show all ' + rows.length + ' ads', { onClick: () => { this.st.all = true; this.drawWall(); } })] : []));
      this.fillPictures(list.slice(0, 25));
      return;
    }
    const shown = this.st.all ? items : items.slice(0, first);
    this.wallBody.replaceChildren(adWall(shown.map(x => (x.meta ? this.tileOf(x.meta) : this.googleTile(x.g))), { label: 'Ads, ' + this.win.dates }));
    this.wallMore.replaceChildren(...(items.length > shown.length ? [btn('Show all ' + items.length + ' ads', { onClick: () => { this.st.all = true; this.drawWall(); } })] : []));
    this.fillPictures(shown.filter(x => x.meta).map(x => x.meta));
  }
  /* ---------- every platform ---------- */
  /** Google, TikTok and the platform spend, read after the Meta wall is up (never holds the page back). */
  loadOther() {
    const b = this.b, win = this.win, model = this.model;
    const fail = e => ({ state: 'error', stateNote: String((e && e.message) || e), rows: [] });
    Promise.all([paidFor(b, win, model).catch(() => ({ rows: [] })),
      connected(b, 'google') ? googleFor(b, win, model).catch(fail) : { state: 'none', rows: [] },
      connected(b, 'tiktok') ? tiktokFor(b, win).catch(fail) : { state: 'none', rows: [] }])
      .then(([paid, google, tiktok]) => {
        if (!this.alive()) return;
        this.other = { loaded: true, platforms: platformList(paid.rows), google, tiktok };
        if (!document.querySelector('.l7-ww .playing')) this.drawWall();
      });
  }
  googleRows() { return (this.other.google && this.other.google.rows) || []; }
  /** The chips: All, then Meta, then each other platform with spend or rows (Google, TikTok, Pinterest...). */
  platformItems() {
    const ids = ['meta'];
    for (const p of this.other.platforms) if (!ids.includes(p.id)) ids.push(p.id);
    if (this.googleRows().length && !ids.includes('google')) ids.push('google');
    if ((this.other.tiktok.rows || []).length && !ids.includes('tiktok')) ids.push('tiktok');
    const n = id => (id === 'meta' ? this.ads.length : id === 'google' ? this.googleRows().length : null);
    return [{ id: 'all', label: 'All', count: this.ads.length + this.googleRows().length }, ...ids.map(id => ({ id, label: platformOf(id).label, count: n(id) }))];
  }
  drawPlat() {
    const items = this.platformItems();
    if (!items.some(x => x.id === this.st.platform)) { if (this.other.loaded) this.st.platform = 'all'; }
    /* one platform only (Meta) and nothing else read yet: no chip row to pick from */
    if (items.length <= 2 && this.other.loaded) { this.platRow.replaceChildren(); return; }
    const back = keepFocus(this.platRow);
    this.platRow.replaceChildren(platformChips(items, this.st.platform, id => { this.st.platform = id; this.st.all = false; this.keepAddress(); this.drawWall(); }));
    back();
  }
  viewSeg() {
    return seg({ items: [{ id: 'tiles', label: 'Tiles' }, { id: 'list', label: 'List' }], value: this.st.view, label: 'Show as', onChange: v => { this.st.view = v; saveSetting(VIEW7, v); this.st.all = false; this.drawWall(); } });
  }
  googleLine() {
    const g = this.googleRows();
    if (!g.length) return '';
    const spend = g.reduce((t, r) => t + (+r.spend || 0), 0);
    const credited = g.filter(r => r.revenue != null), sales = credited.reduce((t, r) => t + (+r.revenue || 0), 0);
    return ' Google: ' + plural(g.length, 'ad') + ', ' + money(spend) + ' spent' + (credited.length ? ', ' + money(sales) + ' in sales.' : '.');
  }
  /** A platform other than Meta: its own ads (Google), or a note and what it does send (TikTok's campaigns). */
  drawOther(id) {
    const P = platformOf(id);
    const back = keepFocus(this.wallTools);
    this.wallTools.replaceChildren(id === 'google' ? h('div', { class: 'l7-ww-tr' }, this.viewSeg()) : h('span'));
    back();
    this.wallMore.replaceChildren();
    if (!this.other.loaded) { this.wallAns.textContent = 'Reading ' + P.label + '.'; this.wallBody.replaceChildren(skeleton7('tiles')); return; }
    if (id === 'google') {
      const g = this.other.google, rows = sortAds(this.googleRows(), this.st.sort === 'roas' ? 'roas' : 'spend');
      if (g.state === 'error') { this.wallAns.textContent = 'Google did not answer.'; this.wallBody.replaceChildren(stateBox({ kind: 'error', title: 'Google did not load', text: g.stateNote || 'Try again in a minute.', action: 'Try again', onAction: this.refresh })); return; }
      const best = rows.filter(r => r.revenue != null && r.purchases >= 3).sort((a, b) => b.roas - a.roas)[0];
      const nGroups = rows.filter(r => r.kind === 'Performance Max').length, nAds = rows.length - nGroups;
      this.wallAns.textContent = !rows.length ? 'No Google ad spent in ' + winText(this.win) + '.' : [nAds ? plural(nAds, 'Google ad') : null, nGroups ? plural(nGroups, 'asset group') : null].filter(Boolean).join(' and ') + ' spent ' + money(rows.reduce((t, r) => t + (+r.spend || 0), 0)) + '.' + (best ? ' Best: ' + best.name + ', ' + ratio(best.roas) + ' ROAS on ' + plural(Math.round(best.purchases), 'sale') + '.' : '');
      const notes = [cxNote(WHY.googleTop + ' Google sends no pictures, so a tile shows the ad’s type and first headline.'), !g.split && this.model !== 'platform' ? cxNote(WHY.googleNoAdCredit) : null,
        g.groupsError ? cxNote(WHY.googlePmaxFail) : null, g.uncredited ? cxNote(uncreditedText(g.uncredited)) : null].filter(Boolean);
      if (!rows.length) { this.wallBody.replaceChildren(...notes); return; }
      const cut = this.st.all ? rows : rows.slice(0, 12);
      this.wallBody.replaceChildren(this.st.view === 'list' ? adsTable(cut, { caption: 'Google ads, ' + this.win.dates, onRow: r => this.googleSheet(r) }) : adWall(cut.map(r => this.googleTile(r)), { label: 'Google ads' }), ...notes);
      this.wallMore.replaceChildren(...(rows.length > cut.length ? [btn('Show all ' + rows.length + ' ads', { onClick: () => { this.st.all = true; this.drawWall(); } })] : []));
      return;
    }
    const t = id === 'tiktok' ? this.other.tiktok.rows || [] : [];
    this.wallAns.textContent = id === 'tiktok' && t.length ? plural(t.length, 'TikTok campaign') + ' spent ' + money(t.reduce((s, r) => s + (+r.spend || 0), 0)) + '.' : P.label + ' has no single ads to show.';
    this.wallBody.replaceChildren(...[cxNote(noAdsWhy(id)), t.length ? table7({ caption: 'TikTok campaigns, ' + this.win.dates, rows: t, sortKey: 'spend', cols: [
      { key: 'name', label: 'Campaign' }, { key: 'spend', label: 'Spend', num: true, keep: true, fmt: money }, { key: 'ctr', label: 'CTR', num: true, keep: true, fmt: v => pct(v, 2) },
      { key: 'cpm', label: 'CPM', num: true, fmt: cents }, { key: 'clicks', label: 'Clicks', num: true, drop: true, fmt: count }] }) : null].filter(Boolean));
  }
  /** A Google ad as a tile: no picture from Google, so its type and first headline stand in, with the Google mark. */
  googleTile(r) {
    const stats = r.revenue != null ? [{ label: 'Sales', value: money(r.revenue) }, { label: 'ROAS', value: ratio(r.roas) }] : [{ label: 'Spend', value: money(r.spend) }, { label: 'CTR', value: pct(r.ctr, 2) }];
    const el = adTile({ ad: { name: r.name, headline: r.headline || r.name, mediaType: 'image' }, stats, set: r.set || r.campaign ? { name: r.set || r.campaign } : null, onOpen: () => this.googleSheet(r) });
    const kind = el.querySelector('.l7-ad-none > span');
    if (kind) kind.textContent = r.kind;
    const pic = el.querySelector('.l7-ad-pic');
    if (pic) pic.append(h('span', { class: 'l7-ad-tag l7-ww-gtag' }, mark('google'), h('span', null, 'Google')));
    return el;
  }
  /** A Google ad's sheet: its headlines and numbers, read only (Google ads change in Google Ads; Ads > Google moves
      campaigns). */
  googleSheet(r) {
    const body = h('div', { class: 'l7-ww-sheet' },
      h('div', { class: 'l7-sh-tags' }, stateChip(null, r.kind), r.strength ? stateChip(null, 'Ad strength: ' + r.strength) : null),
      h('p', { class: 'l7-wn' }, [r.set ? 'Ad group ' + r.set : null, r.campaign ? 'Campaign ' + r.campaign : null].filter(Boolean).join(', ')),
      r.headlines && r.headlines.length ? h('ul', { class: 'l7-ww-heads' }, r.headlines.slice(0, 8).map(x => h('li', null, x))) : null,
      statGrid([{ label: 'Spend', value: money(r.spend) }, { label: 'Sales', value: r.revenue != null ? money(r.revenue) : 'Not credited' },
        { label: 'ROAS', value: ratio(r.roas) }, { label: 'CPA', value: cents(r.cpa) }, { label: 'CTR', value: pct(r.ctr, 2) }, { label: 'CPM', value: cents(r.cpm) }]),
      h('p', { class: 'l7-ww-src' }, 'Spend, CTR, CPM: Google. Sales, ROAS, CPA: ' + (r.revenue != null ? this.credit() : 'not credited') + '.' + (r.why ? ' ' + r.why : '')),
      r.url ? h('a', { href: r.url, target: '_blank', rel: 'noopener noreferrer' }, r.url.replace(/^https?:\/\//, '').replace(/\/$/, '')) : null);
    sheet7({ title: r.name || 'Google ad', body });
  }
  bestLine(a) { if (!a) return ''; return plural(Math.round(+a.purchases || 0), 'sale') + ' at ' + cents(a.cpa) + ' each, ' + ratio(a.roas) + ' ROAS on ' + money(a.spend) + '.'; }
  keepAddress() {
    try { const u = new URL(location.href); const v = [...this.st.states].join(','); v ? u.searchParams.set('show', v) : u.searchParams.delete('show');
      this.st.platform && this.st.platform !== 'all' ? u.searchParams.set('platform', this.st.platform) : u.searchParams.delete('platform'); history.replaceState(history.state, '', u); } catch {}
  }
  statsOf(a) {
    const g = this.goals;
    if (a.obj === 'leads') return [{ label: 'Spend', value: money(a.spend) }, { label: 'Leads', value: count(a.leads) }];
    /* CPA and sales beside ROAS and spend (audit 2026-12-06): the goal measure first, colored against its goal */
    const roas = { label: 'ROAS', value: goalCell(ratio(a.roas), toneOf(a.roas, g.roas, false), false) };
    const cpa = { label: 'CPA', value: goalCell(cents(a.cpa), toneOf(a.cpa, g.cpa, true), true) };
    return [...(g.measure === 'roas' ? [roas, cpa] : [cpa, roas]), { label: 'Sales', value: count(a.purchases) }, { label: 'Spend', value: money(a.spend) }];
  }
  /* one share of the set's spend for the tile, the note and the sibling cards: the ad's spend over its set's spend */
  setSpendOf(a) {
    const set = a.adset || {};
    /* never less than the set's own ads on screen add up to */
    const t = a.adsetId ? this.ads.reduce((n, x) => n + (x.adsetId === a.adsetId ? (+x.spend || 0) : 0), 0) : 0;
    const v = Math.max(okN(set.spend) ? +set.spend : 0, t);
    return v > 0 ? v : null;
  }
  shareOf(a) {
    const t = this.setSpendOf(a);
    return t ? Math.min(1, (+a.spend || 0) / t) : okN(a.setShare) ? a.setShare : null;
  }
  tileOf(a) {
    const s = this.stateOf(a);
    const setName = (a.adset && a.adset.name) || a.adsetName;
    const stats = this.statsOf(a);
    const el = adTile({ ad: a, state: s ? { tone: TONE[s], text: WORDS[s] } : a.obj === 'leads' ? { tone: null, text: 'Lead ad' } : null, stats,
      set: setName ? { name: setName, share: this.shareOf(a) } : null, onOpen: ad => this.openAd(ad), best: !!this.bestId && a.id === this.bestId });
    /* the shared tile prints two stats; the rest go in the same row here, so the kit stays as other pages use it */
    const row = el.querySelector('.l7-ad-st');
    if (row) stats.slice(2).forEach(x => row.append(h('span', null, h('small', null, x.label), h('b', { class: 'l7-num' }, x.value))));
    /* an ad that is off in Meta now says so on its picture (audit 2026-12-06: Cyber Week sets read as running) */
    const pic = el.querySelector('.l7-ad-pic');
    if (pic && isOff(a)) pic.append(h('span', { class: 'l7-ad-tag l7-ww-off', title: 'Meta status: ' + String(a.status).toLowerCase().replace(/_/g, ' ') }, 'Off now'));
    return el;
  }
  /* pictures: the creative read has none; ask the ad creative read for the ads on screen (never in the sample world) */
  fillPictures(list) {
    if (isSample()) return;
    this.asked = this.asked || new Set();
    const ids = list.filter(a => !a.thumb && !this.asked.has(a.id)).map(a => a.id);
    if (!ids.length) return;
    ids.forEach(id => this.asked.add(id));
    adCreatives(ids).then(m => {
      if (!this.alive() || !m || !m.size) return;
      const thumbs = new Map();
      m.forEach((v, k) => { if (v && v.thumb) thumbs.set(String(k), v.thumb); });
      if (applyThumbs(this.ads, thumbs) && !document.querySelector('.l7-ww .playing')) this.drawWall();
    }).catch(() => {});
  }

  /* ---------- the ad's sheet: the ad, then its ad set ---------- */
  openAd(a) {
    const g = this.goals;
    const s = this.stateOf(a);
    const sibs = this.ads.filter(x => x.adsetId && x.adsetId === a.adsetId).sort((x, y) => y.spend - x.spend);
    const set = a.adset || {};
    const setSpend = this.setSpendOf(a) || 0;
    const setNums = this.setNumsOf(a, sibs, setSpend);
    const pic = adTile({ ad: a, play: (ad, done) => videoPlayer(ad, { onClose: () => done() }) });
    pic.classList.add('l7-ww-shpic');
    const days = okN(a.age) ? Math.round(a.age) : null;
    const top = h('div', { class: 'l7-ww-shtop' }, pic, h('div', { class: 'l7-ww-shfacts' },
      h('div', { class: 'l7-sh-tags' }, s ? stateChip(TONE[s], WORDS[s]) : null, isOff(a) ? stateChip(null, 'Off now') : null, days != null ? stateChip(null, plural(days, 'day') + ' live') : null, a.tags && a.tags.angle ? stateChip(null, 'Angle: ' + a.tags.angle) : null),
      h('p', { class: 'l7-wn' }, 'In ' + (set.name || a.adsetName || 'its ad set') + (a.campaign ? ', ' + a.campaign : '')),
      a.landingUrl ? h('a', { href: a.landingUrl, target: '_blank', rel: 'noopener noreferrer' }, a.landingUrl.replace(/^https?:\/\//, '').replace(/\/$/, '')) : null,
      /* no badge on each number: one source line under the grid says whose numbers are whose (audit 2026-12-06) */
      statGrid([
        { label: 'Spend', value: money(a.spend) },
        { label: 'Sales', value: a.obj === 'leads' ? 'Lead ad' : money(a.revenue) },
        { label: 'ROAS', value: goalCell(ratio(a.roas), toneOf(a.roas, g.roas, false), false) },
        { label: 'CPA', value: goalCell(cents(a.cpa), toneOf(a.cpa, g.cpa, true), true), sub: okN(a.platformPurchases) ? 'Meta claims ' + count(a.platformPurchases) + ' sales' : null },
        { label: 'CTR (link)', value: pct(a.ctr, 2) },
        { label: 'Frequency', value: okN(a.frequency) ? (+a.frequency).toFixed(2) : 'No data' }]),
      h('p', { class: 'l7-ww-src' }, 'Spend, CTR, frequency: Meta. Sales, ROAS, CPA: ' + this.credit() + '.'),
      /* the deeper read is a link in the body, so the pinned footer keeps to its two actions on one row (audit 2026-12-06) */
      h('button', { type: 'button', class: 'l7-ww-deep', onClick: () => openAdPanel({ ad: a, adset: a.adsetId ? { id: a.adsetId, name: set.name || a.adsetName, spend: setSpend, roas: setNums.roas, cpa: setNums.cpa, purchases: set.purchases } : null, campaign: a.campaign ? { name: a.campaign } : null, siblings: sibs, goal: g.roas, goalCost: g.cpa, brand: this.b, win: this.win, model: this.model, onOpen: x => this.openAd(x) }) }, 'Days, placements and orders', ic('arrow'))));
    const row = this.st.watch && this.st.watch.find(r => r.ad.id === a.id);
    const tired = row && row.state !== 'failed' ? h('p', { class: 'l7-ww-tired' }, ic(row.state === 'fading' ? 'alert' : 'info'), verdict(row, g).text || 'Not fatigued: CTR held over the last 7 days.') : null;
    const share = this.shareOf(a);
    const setSec = a.adsetId ? h('section', { class: 'l7-shs' }, h('h3', null, 'Its ad set'), h('p', { class: 'l7-wn' }, 'Meta runs the set as one funnel: read the set before the ad.'),
      adSetRow({ set: { name: set.name || a.adsetName || 'Ad set', state: this.setState(setNums),
        stats: [{ label: 'Spend', value: money(setSpend) }, { label: 'ROAS', value: goalCell(ratio(setNums.roas), toneOf(setNums.roas, g.roas, false), false) }, { label: 'CPA', value: goalCell(cents(setNums.cpa), toneOf(setNums.cpa, g.cpa, true), true) }],
        note: share != null ? 'This ad took ' + Math.round(share * 100) + '% of the set’s spend' + (share >= 0.6 && sibs.length > 1 ? ': it opens the funnel for the others. Replace it with a new version, don’t turn it off.' : '.') : null },
      ads: sibs.slice(0, 6).map(x => ({ name: x.name, thumb: x.thumb, video: x.mediaType === 'video', share: this.shareOf(x), tag: x.id === a.id ? 'This ad' : null,
        stats: [{ label: 'Spend', value: money(x.spend) }, { label: 'ROAS', value: goalCell(ratio(x.roas), toneOf(x.roas, g.roas, false), false) }], onClick: x.id === a.id ? null : () => this.openAd(x) })),
      more: sibs.length > 6 ? { text: 'and ' + (sibs.length - 6) + ' more in Ads', onClick: () => this.goAds() } : null })) : null;
    const foot = h('div', { class: 'l7-sh-foot' });
    const drawFoot = () => {
      const live = String(a.status || '').toUpperCase() === 'ACTIVE';
      const sw = this.controls ? btn(live ? 'Pause' : 'Turn on', { kind: live ? '' : 'yes', icon: live ? null : 'play', onClick: async () => {
        sw.disabled = true;
        /* the v7 tables' switch: meta.check, then meta.write (Change Log, Undo in the toast); a house rule opens the full sheet */
        try { await metaSwitch(this.switchOpts(), this.rowOf(a)); } finally { if (sw.isConnected) sw.disabled = false; }
      } }) : null;
      foot.replaceChildren(...[sw,
        this.makeCards ? btn('Make a new version', { icon: 'plus', onClick: () => this.makeVersion(a, row) }) : null].filter(Boolean));
    };
    drawFoot();
    this.footFor = { id: a.id, draw: drawFoot };
    sheet7({ title: a.name || 'Ad', wide: true, body: h('div', { class: 'l7-ww-sheet' }, top, tired, setSec, foot), onClose: () => { this.footFor = null; } });
  }
  /** The set's ROAS and cost per sale: its own read, else worked out from its ads on screen (never "No data" under a
      set whose ad shows a cost per sale). */
  setNumsOf(a, sibs, setSpend) {
    const set = a.adset || {};
    const rev = sibs.reduce((n, x) => n + (okN(x.revenue) ? +x.revenue : 0), 0);
    const buys = sibs.reduce((n, x) => n + (okN(x.purchases) ? +x.purchases : okN(x.cpa) && +x.cpa > 0 ? (+x.spend || 0) / +x.cpa : 0), 0);
    const spend = sibs.reduce((n, x) => n + (+x.spend || 0), 0) || setSpend;
    return { roas: okN(set.roas) ? +set.roas : spend > 0 && rev > 0 ? rev / spend : null,
      cpa: okN(set.cpa) ? +set.cpa : buys > 0 ? spend / buys : null };
  }
  /* ---------- writes from the page ---------- */
  rowOf(a) { const r = this.rows.flatMap(c => c.children).flatMap(s => s.children).find(x => String(x.id) === String(a.id)); return r || { ...a, level: 'ad' }; }
  switchOpts() { return { ...this.editOpts, brand: this.b, editOpts: this.editOpts }; }
  /** After a write or its Undo: the new status on the page's ads and tree, the open sheet's button, the wall. */
  landed(e) {
    if (!e || e.id == null) return;
    applyEdit(this.rows, e);
    const ad = this.ads.find(x => String(x.id) === String(e.id));
    if (ad && e.status) ad.status = e.status;
    if (this.footFor && String(this.footFor.id) === String(e.id) && document.body.contains(document.querySelector('.l7-ww-sheet'))) this.footFor.draw();
  }
  /** Refresh: a new Production card for this ad, filled in (name, type, the brief), in the shared create-card sheet
      (newcard7.js: the board's own New card writes, prod.create then prod.save). Create sends it. */
  makeVersion(a, row) {
    const vid = a.mediaType === 'video';
    const r = row || (this.st.watch || []).find(x => x.ad.id === a.id);
    const why = r && r.read && okN(r.read.ctrBefore) ? 'CTR fell from ' + pct(r.read.ctrBefore, 2) + ' to ' + pct(r.read.ctrAfter, 2) + ' over the last 7 days.' : '';
    const f = { title: 'New version: ' + (a.name || 'ad'), act: this.b.id, format: vid ? 'Video' : 'Static', owner: '', due: '',
      brief: ['Idea: a new version of "' + (a.name || 'this ad') + '". Keep what sells, change the hook and the first frame.',
        'Why: ' + (why || 'people are seeing it often and clicking less.'),
        'Ad: ' + (a.id ? 'Meta ad ' + a.id : '') + ((a.adset && a.adset.name) || a.adsetName ? ', in ' + ((a.adset && a.adset.name) || a.adsetName) : ''),
        a.landingUrl ? 'Link: ' + a.landingUrl : null].filter(Boolean).join('\n') };
    openNewCard({ card: f, sheetTitle: 'Make a new version', face: { thumb: a.thumb, video: vid, name: a.name || 'Ad', sub: (vid ? 'Video' : 'Image') + ' · ' + money(a.spend) + ' spent' } });
  }
  setState(set) {
    const g = this.goals;
    if (!hasGoal(g) || !set) return null;
    const v = g.measure === 'roas' ? toneOf(set.roas, g.roas, false) : toneOf(set.cpa, g.cpa, true);
    return v ? { tone: v, text: v === 'good' ? 'Set meets goal' : 'Set under goal' } : { tone: null, text: 'Set not judged yet' };
  }
  goAds() { location.hash = '#/brand/' + this.b.slug + '/ads/meta'; }

  /* ---------- 3. wearing out ---------- */
  watch() {
    this.watchBody = h('div', null, skeleton7('rows', { n: 4 }));
    this.watchAns = h('p', { class: 'l7-ans' }, 'Checking every ad with $50 or more spent.');
    /* id: the old Wearing out tab lands here (tab cuts, Dec 10 2026: menu.js movedRoute, pages/stack.js) */
    const c = card({ title: 'Fatigued ads', id: 'part-wearing', win: 'Last 7 days vs the 7 before', cls: 'l7-ww-watch', sub: 'Ads people are tiring of: fewer click while the same people see them more often.',
      how: { text: 'Each Meta ad with $50 or more spent is checked on its last 7 days against the 7 before. Refresh means the share of people who click fell 20% or more while the same people saw it more times. Watch means clicks are slipping, not yet far enough to change anything.', limits: 'Google and TikTok do not say how many times the same person saw an ad, so only Meta ads are checked.' } });
    c.append(this.watchAns, this.watchBody);
    return c;
  }
  startWatch() {
    if (!this.ads.length) return;
    const today = this.win.to || localDate(this.b.tz);
    const paint = paintLater(rows => { this.st.watch = rows; this.st.fading = new Set(rows.filter(r => r.state === 'fading').map(r => r.ad.id)); },
      () => { if (this.alive()) { this.drawWatch(); this.drawTiles(); if (!document.querySelector('.l7-ww .playing')) this.drawWall(); } });
    watchFor(this.b, this.ads, { to: today, fresh: this.fresh, alive: this.alive, onRows: paint }).then(rows => { if (this.alive()) paint(rows); },
      () => { if (this.alive()) { this.watchBody.replaceChildren(stateBox({ kind: 'error', title: 'The days did not load', text: 'No ad is called fatigued until they load.', action: 'Try again', onAction: this.refresh })); } });
  }
  drawWatch() {
    const rows = this.st.watch || [];
    const s = watchSummary(rows, this.ads, WATCH_MIN);
    const list = sortWatch(rows.filter(r => r.state === 'fading' || r.state === 'close'), 'drop');
    this.watchAns.textContent = !s.watched ? 'No ad spent $50 or more, so none is checked.'
      : !s.done ? 'Checked ' + (s.read + s.failed) + ' of ' + s.watched + ' ads so far.'
      : s.fading ? plural(s.fading, 'ad is', 'ads are') + ' fatigued, holding ' + pct(s.share) + ' of spend. Make new versions, and keep the ones still above goal running.'
      : 'None of the ' + s.judged + ' ads checked is fatigued.' + (s.close ? ' ' + plural(s.close, 'ad is', 'ads are') + ' slipping.' : '');
    if (!list.length) { this.watchBody.replaceChildren(s.done ? h('p', { class: 'l7-note' }, [s.few ? s.few + ' without enough recent days' : null, s.failed ? s.failed + ' not read' : null].filter(Boolean).join(', ') || 'CTR held on every ad checked.') : skeleton7('rows', { n: 3 })); return; }
    const chg = v => (okN(v) ? (v >= 0 ? 'Up ' : 'Down ') + Math.round(Math.abs(v) * 100) + '%' : 'No data');
    const two = (x, y, f) => (okN(x) && okN(y) ? f(x) + ' → ' + f(y) : 'No data');
    const doBtn = r => {
      const b = btn('New version', { kind: r.state === 'fading' ? '' : 'quiet', icon: 'plus', aria: 'Make a new version of ' + (r.name || 'this ad') });
      b.title = r.say;
      b.addEventListener('click', e => { e.stopPropagation(); this.makeVersion(r._a, r._r); });
      return this.makeCards ? b : h('span', { class: 'l7-wn' }, r.state === 'fading' ? 'Wearing out' : 'Watch');
    };
    /* one line per ad: 40px picture and name, the one button, CTR before → after, its change, frequency, spend */
    const cols = [
      { key: 'name', label: 'Ad', keep: true, fmt: (v, r) => h('span', { class: 'l7-ww-adc' }, r.thumb ? h('img', { src: r.thumb, alt: '', loading: 'lazy' }) : h('span', { class: 'l7-ww-ph', 'aria-hidden': 'true' }, ic('image')), h('span', { class: 'l7-ww-adn', title: v }, v)) },
      { key: 'say', label: 'What to do', keep: true, fmt: (v, r) => doBtn(r) },
      { key: 'ctr', label: 'CTR, 7 days before → last 7', num: true, fmt: (v, r) => two(r.read.ctrBefore, r.read.ctrAfter, x => pct(x, 2)) },
      { key: 'chg', label: 'Change', num: true, fmt: (v, r) => chg(r.read.ctr) },
      { key: 'freq', label: 'Frequency', num: true, fmt: (v, r) => two(r.read.freqBefore, r.read.freqAfter, x => (+x).toFixed(2)) },
      { key: 'spend', label: 'Spend', num: true, keep: true, fmt: money },
    ];
    const trs = list.map(r => ({ id: r.ad.id, name: r.ad.name, thumb: r.ad.thumb, say: sayOf(verdict(r, this.goals).text), ctr: r.read.ctr, chg: r.read.ctr, freq: r.read.frequency, spend: r.ad.spend, read: r.read, state: r.state, _a: r.ad, _r: r }));
    /* six rows, then Show all; under 900px the same rows stack (picture and name, the call, then CTR, frequency, spend) */
    const all = this.st.watchAll || trs.length <= 6;
    const shown = all ? trs : trs.slice(0, 6);
    /* a phone: one row per ad (picture, name, one line of numbers), the small New version button at its right; the row opens
       the ad, the button makes the new version (never a button in a button) */
    const stack = h('ul', { class: 'l7-ww-stack', 'aria-label': 'Fatigued ads' }, ...shown.map(r => h('li', { class: 'l7-ww-sli' },
      h('button', { type: 'button', class: 'l7-ww-srow', onClick: () => this.openAd(r._a) },
        h('span', { class: 'l7-ww-adc' }, r.thumb ? h('img', { src: r.thumb, alt: '', loading: 'lazy' }) : h('span', { class: 'l7-ww-ph', 'aria-hidden': 'true' }, ic('image')),
          h('span', { class: 'l7-ww-sname' }, h('span', { class: 'l7-ww-adn', title: r.name }, r.name),
            h('small', null, 'CTR ' + chg(r.read.ctr).toLowerCase() + ' · ' + money(r.spend))))),
      h('div', { class: 'l7-ww-sdo' }, doBtn(r)))));
    const more = all ? null : h('div', { class: 'l7-ww-more' }, btn('Show all ' + trs.length, { kind: 'quiet', onClick: () => { this.st.watchAll = true; this.drawWatch(); } }));
    /* replaceChildren() writes a null as the text "null": Show all goes in only when there is more (walk Dec 6) */
    this.watchBody.replaceChildren(...[h('div', { class: 'l7-ww-wtbl' }, table7({ cols, rows: shown, density: 'comfy', caption: 'Fatigued ads', onRow: r => this.openAd(r._a) })), stack, more].filter(Boolean));
  }

  /* ---------- 4. what wins, when ads tire ---------- */
  groupCard() {
    let c = null;
    const body = h('div');
    const ans = h('p', { class: 'l7-ans' });
    const draw = () => {
      const g = groupOf(this.st.group);
      const rows = groupRows(this.data[g.rollup]).filter(r => r.key !== 'Untagged' || rowsHave(this.data[g.rollup]));
      const best = rows.filter(r => !r.small && okN(r.roas)).sort((a, b) => b.roas - a.roas)[0];
      ans.textContent = !rows.length ? 'No ' + g.label.toLowerCase() + ' tags on these ads.' : best ? groupName(g, best.key) + ' returns the most: ' + ratio(best.roas) + ' ROAS on ' + pct(best.spendShare) + ' of spend.' : 'No ' + g.label.toLowerCase() + ' has 30 sales yet, so none is called a winner.';
      const top = rows.slice(0, 8);
      const chart = () => rankBars({ best: false, label: 'ROAS by ' + g.label.toLowerCase(), rows: top.map(r => ({ label: groupName(g, r.key), sub: plural(r.ads, 'ad') + ' · ' + pct(r.spendShare) + ' of spend, ' + pct(r.salesShare) + ' of sales', value: r.roas || 0, valueText: ratio(r.roas), chip: r.small ? stateChip(null, 'Small sample') : null })) });
      /* the Chart / Table switch every chart carries (DESIGN 5g); the table is the same rows, one column per number */
      const table = { caption: 'ROAS by ' + g.label.toLowerCase(), sortKey: 'roas', cols: [
        { key: 'name', label: g.label, keep: true },
        { key: 'roas', label: 'ROAS', num: true, keep: true, fmt: v => ratio(v) },
        { key: 'spend', label: 'Spend share', num: true, keep: true, fmt: v => pct(v) },
        { key: 'sales', label: 'Sales share', num: true, keep: true, fmt: v => pct(v) },
        { key: 'ads', label: 'Ads', num: true, keep: true, fmt: v => count(v) }],
        rows: top.map(r => ({ id: r.key, name: groupName(g, r.key) + (r.small ? ' (small sample)' : ''), roas: okN(r.roas) ? +r.roas : null, spend: r.spendShare, sales: r.salesShare, ads: r.ads })) };
      /* a new group draws a new chart: the old one's switch, moved into the head by the frame pass, goes with it */
      const oldSw = c && c.querySelector(':scope > .l7-card-h .l7-view-sw'); if (oldSw) oldSw.remove();
      body.replaceChildren(rows.length ? withTable(chart(), table) : stateBox({ kind: 'empty', title: 'Nothing tagged', text: 'Ads get an angle when their brief is filed in Asana.' }));
    };
    const pick = seg({ items: GROUPS.filter(x => x.rollup).map(x => ({ id: x.id, label: x.label })), value: this.st.group, label: 'Group by', onChange: id => { this.st.group = id; draw(); } });
    /* the head row holds the title and the Chart / Table switch (as in the card beside it, so the two line up); the
       group switch leads the body. The range is the page's, so no pill */
    c = card({ title: 'ROAS by ad type', cls: 'l7-ww-groups', sub: 'Ads grouped by type, angle or hook, and the return on each group’s spend.' });
    c.append(h('div', { class: 'l7-ww-seg' }, pick), ans, body);
    draw();
    return c;
  }
  tireCard() {
    const cols = tireColumns(this.data.fatigue);
    const cross = crossesAt(cols, this.goals.cpa);
    const c = card({ title: 'CPA by ad age', cls: 'l7-ww-tire', sub: 'What a sale costs as ads get older, so you know when to have new ones ready.',
      how: { text: 'Ads are grouped by how long they have been running. CPA is each group’s spend over its sales. The dashed line is the goal cost per sale, and the first age over it is named.', limits: 'An age with fewer than 5 sales is marked small sample, and its CPA can swing a lot.' } });
    c.append(h('p', { class: 'l7-ans' }, !cols.some(x => x.value != null) ? 'Not enough sales by age to say.' : cross ? 'CPA crosses the ' + cents(this.goals.cpa) + ' goal in ' + cross.toLowerCase() + '. Have new versions ready before then.' : okN(this.goals.cpa) ? 'No age with enough sales is over the ' + cents(this.goals.cpa) + ' goal.' : 'No CPA goal, so no crossing point.'));
    if (cols.some(x => x.value != null)) {
      /* the goal line (the brand's goal cost per sale) across the plot; the ages over it are tinted, and say so in words */
      const goal = okN(this.goals.cpa) && +this.goals.cpa > 0 ? +this.goals.cpa : null;
      const over = x => goal != null && okN(x.value) && +x.value > goal;
      const chart = barChart({ points: cols.map(x => ({ label: x.label, value: x.value || 0, tip: { t: x.label, v: cents(x.value), s: plural(x.ads, 'ad') + ', ' + money(x.spend) + (x.small ? ', small sample' : '') + (over(x) ? ', over the goal' : '') } })),
        axis: v => '$' + Math.round(v), best: false, inWell: true, height: 220, goal: goal != null ? { value: goal, label: 'Goal ' + cents(goal) } : null });
      chart.querySelectorAll('.l7-col').forEach((el, i) => { if (over(cols[i])) el.classList.add('over'); });
      const table = { caption: 'CPA by ad age', cols: [
        { key: 'age', label: 'Ad age', keep: true, sort: false },
        { key: 'cpa', label: 'CPA', num: true, keep: true, fmt: (v, r) => (r.over ? goalCell(cents(v), 'bad', true) : cents(v)) },
        { key: 'ads', label: 'Ads', num: true, keep: true, fmt: v => count(v) },
        { key: 'spend', label: 'Spend', num: true, keep: true, fmt: v => money(v) }],
        rows: cols.map((x, i) => ({ id: 'a' + i, age: x.label + (x.small ? ' (small sample)' : ''), cpa: okN(x.value) ? +x.value : null, ads: x.ads, spend: x.spend, over: over(x) })) };
      c.append(withTable(chart, table));
    }
    return c;
  }
}

/** The watch verdict without its first word (the chip says Refresh or Watch). */
const sayOf = t => { const rest = String(t || '').replace(/^(Refresh|Watch): (make a new version\.\s*)?/, '').trim(); return rest || 'Make a new version of it.'; };
const rowsHave = rows => (rows || []).some(r => r && r.key && r.key !== 'Untagged');

/** The ads as a campaign > ad set > ad tree, so the on/off sheet (edit.js) can read the ad set first. Campaigns are
    keyed by name (the creative read carries no campaign id); writes go by the ad's own id. */
function treeOf(ads) {
  const camps = new Map();
  for (const a of ads) {
    const ck = a.campaign || 'Campaign';
    if (!camps.has(ck)) camps.set(ck, { id: 'c:' + ck, level: 'campaign', name: ck, children: [], _sets: new Map() });
    const c = camps.get(ck);
    const sk = a.adsetId || 's:' + ck;
    if (!c._sets.has(sk)) { const s = { id: sk, level: 'adset', name: (a.adset && a.adset.name) || a.adsetName || 'Ad set', spend: a.adset ? a.adset.spend : null, roas: a.adset ? a.adset.roas : null, cpa: a.adset ? a.adset.cpa : null, children: [] }; c._sets.set(sk, s); c.children.push(s); }
    c._sets.get(sk).children.push({ ...a, level: 'ad' });
  }
  return [...camps.values()].map(c => { delete c._sets; return c; });
}
