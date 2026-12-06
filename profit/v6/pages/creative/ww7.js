/* Creative > What works on the v7 design system (profit/DESIGN.md 5i), behind the look switch (look.js isV7, ?v7=1).
   what-works.js hands off here only in the new look; the old look never loads this file. Same reads as the old page.

   The page's question: which ads are making money right now, and which are wearing out?
   Its job: keep the winners running, ask for new versions of the tiring ones, turn an ad off where you read it.
   Covers Meta only, and says so in its first line: Google sends no ad pictures (search text and Performance Max asset
   groups) and TikTok is read by campaign, so neither has ads to show here yet.

   Top to bottom (card size follows the data):
     1. The question line, then one row of tiles: spend on ads meeting goal, ads wearing out, spend on new ads (with
        its 12 week line), ads that spent. Each opens its pop-up.
     2. The ads (wide): the wall of real pictures, biggest spend first; a video plays in place; each card says its goal
        state in words, its two numbers by the brand's goal measure and how much of its ad set it carries. Chips filter
        (the address keeps them, ?show=meeting,under), sort, Show all. A card opens the ad's sheet: the ad, its numbers,
        then its AD SET (the ad set first rule: the set's scorecard and its other ads), then Turn off or on (write.js
        meta.check and meta.write through edit.js, so the Change Log has it with Undo).
     3. Wearing out (wide, a table of 5 columns): every ad with $50 or more spent, CTR and frequency last 7 days against
        the 7 before; the words are Refresh, never Cut (above goal, or the main ad of a working set: keep it running).
     4. Paired cards: what wins by angle, format or type (ranked bars, share of spend against share of sales), and when
        ads tire here (cost per sale by age, the goal in the answer).
   Attribution: sales, ROAS, cost per sale are the picked model (Triple Whale unless the brand has none); spend, CTR and
   frequency are Meta's own. Sample mode: pictures from pages/_sample/ads, writes to the sample writer only. */

import { h, ic } from '../../kit/v7-dom.js';
import { numText } from '../../kit/number.js';
import { keepFocus, card, tile, stateChip, btn, sheet7, table7, adSetRow, adTile, adWall, pageAsk, rankBars, barChart, seg, chip, select7, spark, metricPop, statGrid, stateBox, skeleton7, srcBadge } from '../../kit/v7.js';
import { videoPlayer } from '../../kit/admedia.js';
import { isSample, settingNow, saveSetting } from '../../data.js';
import { setWriter } from '../../write.js';
import { localDate, adRowsWindow } from '../../window.js';
import { headSource, headAsOf, SHELF } from '../../heads.js';
import { adCreatives } from '../../metrics.js';
import { openAdPanel } from '../ads/detail.js';
import { openEdit } from '../ads/edit.js';
import { controlsFor } from '../ads/v7-model.js';
import { sampleWrite, sampleObjects } from '../ads/write-sample.js';
import { creativeFor, goalsFor, watchFor, aovOf } from './ww/reads.js';
import { watchSummary, verdict, sortWatch, paintLater, WATCH_MIN } from './ww/watch.js';
import { tileModel, goalState, STATE_LABEL, groupRows, groupOf, groupName, GROUPS, SORTS, sortAds, filterAds, modelFor, sourceLine, tireColumns, crossesAt, weekColumns, hasGoal, goalWords, freshNow, applyThumbs } from './ww/model.js';
import { sampleThumb } from './ww/sample.js';
import { addStyles } from '../../kit.js';
import { WW7_CSS } from './ww7-css.js';

const SORT = 'whatworks.sort';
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
const TONE = { meeting: 'good', under: 'bad', early: null, fading: 'bad' };
const WORDS = { meeting: 'Meeting goal', under: 'Under goal', early: 'Too early to judge', fading: 'Wearing out' };

/** A number against its goal: an arrow and a word with the color, never color alone. */
function goalCell(text, tone, low) {
  if (!tone) return text;
  const good = tone === 'good', up = good !== !!low;
  return h('span', { class: 'l7-gc l7-t-' + tone }, ic(up ? 'arrow-up' : 'arrow-down'), text, h('span', { class: 'l7-sr' }, good ? (low ? ', under goal' : ', above goal') : (low ? ', over goal' : ', under goal')));
}
const toneOf = (v, goal, low) => (!okN(v) || !okN(goal) ? null : low ? (+v <= +goal ? 'good' : 'bad') : (+v >= +goal ? 'good' : 'bad'));

/* ---------- the page ---------- */
export function renderWhatWorks7(el, ctx) { run(el, ctx, false); }
export function cleanupWhatWorks7() { ALIVE = false; TICKET++; if (isSample()) setWriter(null); }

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
    this.st = { states: new Set((q.get('show') || '').split(',').filter(x => x in WORDS)), sort: settingNow(SORT, 'spend'), all: false, group: 'angle', watch: null, fading: new Set() };
    this.controls = controlsFor(ctx.session, this.b, { failed: false });
    this.rows = treeOf(this.ads);
    this.editOpts = { brand: this.b, rows: this.rows, win: this.win, model: o.model, goal: o.goals.roas, goalCost: o.goals.cpa, onDone: () => {}, onUndo: () => {} };
  }

  draw() {
    const src = [headSource({ id: this.line.logo || 'meta', name: 'Ad rows (' + this.line.text + ')', asOf: this.data.asOf, error: null, shelf: SHELF.nightly })];
    this.ctx.setHead({ asOf: headAsOf(src), sources: src });
    if (isSample()) { setWriter(sampleWrite); sampleObjects(this.rows); }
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
    /* ?ad=<id> opens that ad's sheet (a link from a call, a Slack note or a screenshot run) */
    const want = new URLSearchParams(location.search).get('ad');
    const hit = want && this.ads.find(a => String(a.id) === want);
    if (hit) this.openAd(hit);
  }

  ask() {
    const yest = this.win.forToday ? ' Showing yesterday: Meta sends ad rows once a night, so today has none yet.' : '';
    return pageAsk({ q: 'Which ads make money, and which are getting old?',
      a: 'Meta ads only. Google sends no ad pictures and TikTok is read by campaign, so they are not here yet. Sales by ' + this.credit() + ', spend and clicks by Meta.' + yest,
      src: [srcBadge('meta'), srcBadge(this.line.logo === 'triple_whale' ? 'tw' : null)].filter(Boolean) });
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
    const tiles = [
      tile({ label: 'Money on ads hitting goal', src: this.line.logo === 'triple_whale' ? 'tw' : 'meta', text: !hasGoal(this.goals) ? 'No goal' : meet ? meet.pct + '%' : '-',
        sub: h('div', { class: 'l7-wn' }, !hasGoal(this.goals) ? (this.goals.notLoaded ? 'Goal not loaded' : 'No Meta goal set in Brand settings') : meet ? money(meet.spend) + ' of ' + money(total) + ', ' + plural(meet.n, 'ad') : 'No ad has met it yet'),
        win: hasGoal(this.goals) ? 'Goal: ' + goalWords(this.goals) : winText(this.win), onClick: () => this.splitPop(split, total) }),
      tile({ label: 'Ads wearing out', src: 'meta', text: !w ? '…' : w.judged ? String(w.fading) : '-',
        sub: h('div', { class: 'l7-wn' }, !w ? 'Checking every ad with $50+ spend' : !w.done ? 'Checked ' + (w.read + w.failed) + ' of ' + w.watched : w.fading ? 'Holding ' + pct(w.share) + ' of spend' : 'Of ' + w.judged + ' checked, none is tiring'),
        win: 'CTR down 20%+ with frequency up', onClick: () => this.watchCard && this.watchCard.scrollIntoView({ behavior: smooth(), block: 'start' }) }),
      tile({ label: 'Money on new ads', src: 'meta', text: okN(freshV) ? pct(freshV) : '-',
        sub: wk.some(x => x.fresh != null) ? spark({ points: wk.map(x => ({ label: 'Week of ' + md(x.date), value: x.fresh || 0 })), fmt: v => pct(v), label: 'Share of spend on new ads, 12 weeks' }) : null,
        win: 'Ads under 14 days old, last 7 days; line is 12 weeks', onClick: () => this.weeksPop(wk) }),
      tile({ label: 'Ads that spent', src: 'meta', text: t.count == null ? '-' : t.capped ? '400+' : String(t.count), win: winText(this.win),
        sub: h('div', { class: 'l7-wn' }, money(total) + ' spent'), onClick: () => this.wallCard.scrollIntoView({ behavior: smooth(), block: 'start' }) }),
    ];
    this.tilesRow.replaceChildren(...tiles);
  }
  splitPop(split, total) {
    const parts = split ? split.parts : [];
    metricPop({ title: 'Spend by goal state', value: total ? money(total) : '-', win: winText(this.win),
      rows: parts.map(p => ({ label: STATE_LABEL[p.id] || p.label, value: money(p.spend) + ' · ' + (p.pct != null ? p.pct + '%' : '-') + ' · ' + plural(p.n, 'ad') })),
      text: hasGoal(this.goals) ? 'Judged on ' + goalWords(this.goals) + '. An ad is too early under 3 days live or under 2x the goal cost per sale spent.' : 'Set a Meta goal in Brand settings to judge the ads.' });
  }
  weeksPop(wk) {
    metricPop({ title: 'New ads by week', value: wk.length ? String(wk.reduce((s, x) => s + x.launched, 0)) : '-', win: 'Last 12 weeks',
      rows: wk.slice().reverse().map(x => ({ label: 'Week of ' + md(x.date), value: plural(x.launched, 'new ad') + (x.fresh != null ? ' · ' + pct(x.fresh) + ' of spend on new ads' : '') })),
      text: 'Meta needs new ads to keep finding people. A week with none shows up here first.' });
  }

  /* ---------- 2. the wall ---------- */
  wall() {
    this.wallBody = h('div', { class: 'l7-ww-wall' });
    this.wallTools = h('div', { class: 'l7-ww-tools' });
    this.wallMore = h('div', { class: 'l7-ww-more' });
    this.wallAns = h('p', { class: 'l7-ans' });
    const c = card({ title: 'Every ad, biggest spend first', win: winText(this.win), cls: 'l7-ww-wallcard' });
    c.append(this.wallAns, this.wallTools, this.wallBody, this.wallMore);
    return c;
  }
  stateOf(a) { return this.st.fading.has(a.id) ? 'fading' : goalState(a, this.goals); }
  drawWall() {
    const g = this.goals, ads = this.ads;
    const n = id => (id === 'fading' ? this.st.fading.size : ads.filter(a => goalState(a, g) === id).length);
    const meeting = ads.filter(a => goalState(a, g) === 'meeting');
    this.bestId = meeting.length ? (sortAds(meeting, g.measure === 'roas' ? 'roas' : 'cpa')[0] || {}).id : null;
    this.wallAns.textContent = !ads.length ? 'No Meta ad spent in ' + this.win.dates + '.'
      : !hasGoal(g) ? plural(ads.length, 'ad') + ' spent. Set a Meta goal in Brand settings to see which meet it.'
      : meeting.length + ' of ' + plural(ads.length, 'ad') + ' meet the goal. The best, ' + (sortAds(meeting, g.measure === 'roas' ? 'roas' : 'cpa')[0] || {}).name + ', ' + (meeting.length ? this.bestLine(sortAds(meeting, g.measure === 'roas' ? 'roas' : 'cpa')[0]) : '') ;
    if (!meeting.length && hasGoal(g) && ads.length) this.wallAns.textContent = 'None of ' + plural(ads.length, 'ad') + ' meets the goal yet.';
    const ids = [...(hasGoal(g) ? ['meeting', 'under', 'early'] : []), ...(this.st.fading.size ? ['fading'] : [])];
    const chips = ids.map(id => chip(WORDS[id], { on: this.st.states.has(id), count: n(id), onClick: () => { this.st.states.has(id) ? this.st.states.delete(id) : this.st.states.add(id); this.st.all = false; this.keepAddress(); this.drawWall(); } }));
    const sort = select7({ value: this.st.sort, label: 'Sort by', options: SORTS.map(s => ({ value: s.value, label: 'Sort: ' + s.label })), onChange: v => { this.st.sort = v; saveSetting(SORT, v); this.drawWall(); } });
    const back = keepFocus(this.wallTools);
    this.wallTools.replaceChildren(h('div', { class: 'l7-ww-chips', role: 'group', 'aria-label': 'Show only' }, chips), sort.el);
    back();
    if (!ads.length) { this.wallBody.replaceChildren(stateBox({ kind: 'empty', title: 'No ads spent in ' + this.win.dates, text: 'Pick a longer range at the top to see more ads.' })); this.wallMore.replaceChildren(); return; }
    const states = [...this.st.states];
    const list = sortAds(states.length ? ads.filter(a => states.some(s => (s === 'fading' ? this.st.fading.has(a.id) : goalState(a, g) === s))) : ads, this.st.sort);
    if (!list.length) { this.wallBody.replaceChildren(stateBox({ kind: 'filtered', title: 'No ads match', text: 'Clear a chip to see more ads.' })); this.wallMore.replaceChildren(); return; }
    /* two full rows of the grid at its current width (a phone shows two across, three rows) */
    const w = (this.wallBody.clientWidth || this.wallCard.clientWidth - 40 || 1000);
    const per = innerWidth < 768 ? 2 : Math.max(1, Math.floor((w + 16) / (200 + 16)));
    const first = per * (innerWidth < 768 ? 3 : 2);
    const shown = this.st.all ? list : list.slice(0, first);
    this.wallBody.replaceChildren(adWall(shown.map(a => this.tileOf(a)), { label: 'Ads, ' + this.win.dates }));
    this.wallMore.replaceChildren(list.length > shown.length ? btn('Show all ' + list.length + ' ads', { onClick: () => { this.st.all = true; this.drawWall(); } }) : null);
    this.fillPictures(shown);
  }
  bestLine(a) { if (!a) return ''; return this.goals.measure === 'roas' ? 'returns ' + ratio(a.roas) + ' on ' + money(a.spend) + '.' : 'gets a sale for ' + cents(a.cpa) + ' on ' + money(a.spend) + '.'; }
  keepAddress() {
    try { const u = new URL(location.href); const v = [...this.st.states].join(','); v ? u.searchParams.set('show', v) : u.searchParams.delete('show'); history.replaceState(history.state, '', u); } catch {}
  }
  statsOf(a) {
    const g = this.goals;
    if (a.obj === 'leads') return [{ label: 'Spend', value: money(a.spend) }, { label: 'Leads', value: count(a.leads) }];
    const main = g.measure === 'roas' ? { label: 'ROAS', value: goalCell(ratio(a.roas), toneOf(a.roas, g.roas, false), false) } : { label: 'Per sale', value: goalCell(cents(a.cpa), toneOf(a.cpa, g.cpa, true), true) };
    return [main, { label: 'Spend', value: money(a.spend) }];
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
    return adTile({ ad: a, state: s ? { tone: TONE[s], text: WORDS[s] } : a.obj === 'leads' ? { tone: null, text: 'Lead ad' } : null, stats: this.statsOf(a),
      set: setName ? { name: setName, share: this.shareOf(a) } : null, onOpen: ad => this.openAd(ad), best: !!this.bestId && a.id === this.bestId });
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
    const pic = adTile({ ad: a, play: (ad, done) => videoPlayer(ad, { onClose: () => done() }) });
    pic.classList.add('l7-ww-shpic');
    const days = okN(a.age) ? Math.round(a.age) : null;
    const top = h('div', { class: 'l7-ww-shtop' }, pic, h('div', { class: 'l7-ww-shfacts' },
      h('div', { class: 'l7-sh-tags' }, s ? stateChip(TONE[s], WORDS[s]) : null, days != null ? stateChip(null, plural(days, 'day') + ' live') : null, a.tags && a.tags.angle ? stateChip(null, 'Angle: ' + a.tags.angle) : null),
      h('p', { class: 'l7-wn' }, 'In ' + (set.name || a.adsetName || 'its ad set') + (a.campaign ? ', ' + a.campaign : '')),
      a.landingUrl ? h('a', { href: a.landingUrl, target: '_blank', rel: 'noopener noreferrer' }, a.landingUrl.replace(/^https?:\/\//, '').replace(/\/$/, '')) : null,
      statGrid([
        { label: 'Spend', value: money(a.spend), src: 'meta' },
        { label: 'Sales', value: a.obj === 'leads' ? 'Lead ad' : money(a.revenue), src: 'tw' },
        { label: 'ROAS', value: goalCell(ratio(a.roas), toneOf(a.roas, g.roas, false), false), src: 'tw' },
        { label: 'Cost per sale', value: goalCell(cents(a.cpa), toneOf(a.cpa, g.cpa, true), true), src: 'tw', sub: okN(a.platformPurchases) ? 'Meta claims ' + count(a.platformPurchases) + ' sales' : null },
        { label: 'CTR (link)', value: pct(a.ctr, 2), src: 'meta' },
        { label: 'Frequency', value: okN(a.frequency) ? (+a.frequency).toFixed(2) : 'No data', src: 'meta' }])));
    const row = this.st.watch && this.st.watch.find(r => r.ad.id === a.id);
    const tired = row && row.state !== 'failed' ? h('p', { class: 'l7-ww-tired' }, ic(row.state === 'fading' ? 'alert' : 'info'), verdict(row, g).text || 'Not wearing out: CTR held over the last 7 days.') : null;
    const share = this.shareOf(a);
    const setSec = a.adsetId ? h('section', { class: 'l7-shs' }, h('h3', null, 'Its ad set'), h('p', { class: 'l7-wn' }, 'Meta runs the set as one funnel: read the set before the ad.'),
      adSetRow({ set: { name: set.name || a.adsetName || 'Ad set', state: this.setState(set),
        stats: [{ label: 'Spend', value: money(setSpend), src: 'meta' }, { label: 'ROAS', value: goalCell(ratio(set.roas), toneOf(set.roas, g.roas, false), false), src: 'tw' }, { label: 'Per sale', value: goalCell(cents(set.cpa), toneOf(set.cpa, g.cpa, true), true), src: 'tw' }],
        note: share != null ? 'This ad took ' + Math.round(share * 100) + '% of the set’s spend' + (share >= 0.6 && sibs.length > 1 ? ': it opens the funnel for the others, so replace it with a new version rather than turn it off.' : '.') : null },
      ads: sibs.slice(0, 6).map(x => ({ name: x.name, thumb: x.thumb, video: x.mediaType === 'video', share: this.shareOf(x), tag: x.id === a.id ? 'This ad' : null,
        stats: [{ label: 'Spend', value: money(x.spend) }, { label: 'ROAS', value: goalCell(ratio(x.roas), toneOf(x.roas, g.roas, false), false) }], onClick: x.id === a.id ? null : () => this.openAd(x) })),
      more: sibs.length > 6 ? { text: 'and ' + (sibs.length - 6) + ' more in Ads', onClick: () => this.goAds() } : null })) : null;
    const live = String(a.status || '').toUpperCase() === 'ACTIVE';
    const foot = h('div', { class: 'l7-sh-foot' },
      this.controls ? btn(live ? 'Turn this ad off' : 'Turn this ad on', { kind: live ? '' : 'yes', icon: 'edit', onClick: () => openEdit({ ...this.editOpts, row: { ...a, level: 'ad' }, start: 'status' }) }) : null,
      btn('Days, placements and orders', { onClick: () => openAdPanel({ ad: a, adset: a.adsetId ? { id: a.adsetId, name: set.name || a.adsetName, spend: setSpend, roas: set.roas, cpa: set.cpa, purchases: set.purchases } : null, campaign: a.campaign ? { name: a.campaign } : null, siblings: sibs, goal: g.roas, goalCost: g.cpa, brand: this.b, win: this.win, model: this.model, onOpen: x => this.openAd(x) }) }));
    sheet7({ title: a.name || 'Ad', wide: true, body: h('div', { class: 'l7-ww-sheet' }, top, tired, setSec, foot) });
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
    const c = card({ title: 'Ads people are tired of', win: 'Last 7 days vs the 7 before', cls: 'l7-ww-watch' });
    c.append(this.watchAns, this.watchBody);
    return c;
  }
  startWatch() {
    if (!this.ads.length) return;
    const today = this.win.to || localDate(this.b.tz);
    const paint = paintLater(rows => { this.st.watch = rows; this.st.fading = new Set(rows.filter(r => r.state === 'fading').map(r => r.ad.id)); },
      () => { if (this.alive()) { this.drawWatch(); this.drawTiles(); if (!document.querySelector('.l7-ww .playing')) this.drawWall(); } });
    watchFor(this.b, this.ads, { to: today, fresh: this.fresh, alive: this.alive, onRows: paint }).then(rows => { if (this.alive()) paint(rows); },
      () => { if (this.alive()) { this.watchBody.replaceChildren(stateBox({ kind: 'error', title: 'The days did not load', text: 'No ad is called wearing out until they do.', action: 'Try again', onAction: this.refresh })); } });
  }
  drawWatch() {
    const rows = this.st.watch || [];
    const s = watchSummary(rows, this.ads, WATCH_MIN);
    const list = sortWatch(rows.filter(r => r.state === 'fading' || r.state === 'close'), 'drop');
    this.watchAns.textContent = !s.watched ? 'No ad spent $50 or more, so none is checked.'
      : !s.done ? 'Checked ' + (s.read + s.failed) + ' of ' + s.watched + ' ads so far.'
      : s.fading ? plural(s.fading, 'ad is', 'ads are') + ' wearing out, holding ' + pct(s.share) + ' of spend. Make new versions; keep the ones still above goal running.'
      : 'None of the ' + s.judged + ' ads checked is wearing out.' + (s.close ? ' ' + plural(s.close, 'ad is', 'ads are') + ' slipping.' : '');
    if (!list.length) { this.watchBody.replaceChildren(s.done ? h('p', { class: 'l7-note' }, [s.few ? s.few + ' without enough recent days' : null, s.failed ? s.failed + ' not read' : null].filter(Boolean).join(', ') || 'CTR held on every ad checked.') : skeleton7('rows', { n: 3 })); return; }
    const chg = v => (okN(v) ? (v >= 0 ? 'up ' : 'down ') + Math.round(Math.abs(v) * 100) + '%' : '');
    const cols = [
      { key: 'name', label: 'Ad', keep: true, fmt: (v, r) => h('span', { class: 'l7-ww-adc' }, r.thumb ? h('img', { src: r.thumb, alt: '', loading: 'lazy' }) : h('span', { class: 'l7-ww-ph', 'aria-hidden': 'true' }, ic('image')), h('span', null, v)) },
      { key: 'say', label: 'What to do', keep: true, fmt: (v, r) => h('span', { class: 'l7-ww-say' }, stateChip(r.state === 'fading' ? 'bad' : null, r.state === 'fading' ? 'Refresh' : 'Watch'), h('small', null, v)) },
      { key: 'ctr', label: 'CTR', num: true, fmt: (v, r) => h('span', null, pct(r.read.ctrBefore, 2) + ' to ' + pct(r.read.ctrAfter, 2), h('small', { class: 'l7-wn' }, ' ' + chg(r.read.ctr))) },
      { key: 'freq', label: 'Frequency', num: true, fmt: (v, r) => (okN(r.read.freqAfter) ? (+r.read.freqBefore).toFixed(2) + ' to ' + (+r.read.freqAfter).toFixed(2) : 'No data') },
      { key: 'spend', label: 'Spend', num: true, keep: true, fmt: money },
    ];
    const trs = list.map(r => ({ id: r.ad.id, name: r.ad.name, thumb: r.ad.thumb, say: sayOf(verdict(r, this.goals).text), ctr: r.read.ctr, freq: r.read.frequency, spend: r.ad.spend, read: r.read, state: r.state, _a: r.ad }));
    /* six rows, then Show all; under 900px the same rows stack (picture and name, the call, then CTR, frequency, spend) */
    const all = this.st.watchAll || trs.length <= 6;
    const shown = all ? trs : trs.slice(0, 6);
    const stack = h('ul', { class: 'l7-ww-stack', 'aria-label': 'Ads wearing out' }, ...shown.map(r => h('li', null, h('button', { type: 'button', class: 'l7-ww-srow', onClick: () => this.openAd(r._a) },
      cols[0].fmt(r.name, r), cols[1].fmt(r.say, r),
      h('dl', { class: 'l7-ww-snums' }, h('div', null, h('dt', null, 'CTR'), h('dd', null, cols[2].fmt(r.ctr, r))), h('div', null, h('dt', null, 'Frequency'), h('dd', null, cols[3].fmt(r.freq, r))), h('div', null, h('dt', null, 'Spend'), h('dd', null, money(r.spend))))))));
    const more = all ? null : h('div', { class: 'l7-ww-more' }, btn('Show all ' + trs.length, { kind: 'quiet', onClick: () => { this.st.watchAll = true; this.drawWatch(); } }));
    this.watchBody.replaceChildren(h('div', { class: 'l7-ww-wtbl' }, table7({ cols, rows: shown, density: 'comfy', caption: 'Ads wearing out', onRow: r => this.openAd(r._a) })), stack, more);
  }

  /* ---------- 4. what wins, when ads tire ---------- */
  groupCard() {
    const body = h('div');
    const c = card({ title: 'What kind of ad sells best', win: winText(this.win), cls: 'l7-ww-groups' });
    const ans = h('p', { class: 'l7-ans' });
    const draw = () => {
      const g = groupOf(this.st.group);
      const rows = groupRows(this.data[g.rollup]).filter(r => r.key !== 'Untagged' || rowsHave(this.data[g.rollup]));
      const best = rows.filter(r => !r.small && okN(r.roas)).sort((a, b) => b.roas - a.roas)[0];
      ans.textContent = !rows.length ? 'No ' + g.label.toLowerCase() + ' tags in this read.' : best ? groupName(g, best.key) + ' returns the most: ' + ratio(best.roas) + ' ROAS on ' + pct(best.spendShare) + ' of spend.' : 'No ' + g.label.toLowerCase() + ' has 30 sales yet, so none is called a winner.';
      body.replaceChildren(rows.length ? rankBars({ label: 'ROAS by ' + g.label.toLowerCase(), rows: rows.slice(0, 8).map(r => ({ label: groupName(g, r.key), sub: plural(r.ads, 'ad') + ' · ' + pct(r.spendShare) + ' of spend, ' + pct(r.salesShare) + ' of sales', value: r.roas || 0, valueText: ratio(r.roas), chip: r.small ? stateChip(null, 'Small sample') : null })) }) : stateBox({ kind: 'empty', title: 'Nothing tagged', text: 'Ads get an angle when their brief is filed in Asana.' }));
    };
    const pick = seg({ items: GROUPS.filter(x => x.rollup).map(x => ({ id: x.id, label: x.label })), value: this.st.group, label: 'Group by', onChange: id => { this.st.group = id; draw(); } });
    c.append(ans, h('div', { class: 'l7-ww-seg' }, pick), body);
    draw();
    return c;
  }
  tireCard() {
    const cols = tireColumns(this.data.fatigue);
    const cross = crossesAt(cols, this.goals.cpa);
    const c = card({ title: 'How long an ad lasts', win: winText(this.win), cls: 'l7-ww-tire' });
    c.append(h('p', { class: 'l7-ans' }, !cols.some(x => x.value != null) ? 'Not enough sales by age to say.' : cross ? 'Cost per sale crosses the ' + cents(this.goals.cpa) + ' goal in ' + cross.toLowerCase() + '. Have new versions ready before then.' : okN(this.goals.cpa) ? 'No age with enough sales is over the ' + cents(this.goals.cpa) + ' goal.' : 'No cost per sale goal, so no crossing point.'));
    if (cols.some(x => x.value != null)) c.append(barChart({ points: cols.map(x => ({ label: x.label, value: x.value || 0, tip: { t: x.label, v: cents(x.value), s: plural(x.ads, 'ad') + ', ' + money(x.spend) + (x.small ? ', small sample' : '') } })), axis: v => '$' + Math.round(v), best: false, inWell: true, height: 220 }));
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
