/* Creative > Best ads (2026-12-13; the new look only). Its question: which of our ads should we remake and hand to
   creators? Its job: one list a client or the team can download from.
   The rule is Cole's (2026-12-11), applied by the server (account-health /api/ads sort=best): the most Triple Whale
   sales (last click), at least 10, at no more than 1.25x the brand's goal cost per sale. Copies of one creative count
   once. Videos and stills are separate lists. Its own window (30 days, 90 days, 12 months, All time; ?best_win=),
   12 months by default, never the dates at the top: "what has worked" is a long question.
   Each card: the picture (videos play in place), Sales and Cost per sale, ROAS and Spend, tags (copies, Warm audience,
   Sale ad, Partnership) and Download (the video file, or the full size still). A client sees its own brand only (the
   worker's client allowlist holds /api/ads, /api/ad-video and /api/ad-original to the brand's own ads).
   Reads: GET only, three /api/ads calls (one per kind) plus covers through metrics.js adCreatives. No writes. */

import { h } from '../../kit/v7-dom.js';
import { card, adTile, adWall, seg, stateBox, btn } from '../../kit/v7.js';
import { videoPlayer } from '../../kit/admedia.js';
import { addStyles } from '../../kit.js';
import { headSource, headAsOf, SHELF } from '../../heads.js';
import { isSample, adVideo, adOriginal, mediaFile } from '../../data.js';
import { load } from '../../reads.js';
import { localDate } from '../../window.js';
import { adCreatives } from '../../metrics.js';
import { cxStyles, howFold, ask, pageFrame, money, ratio, count } from './all/view.js';
import { goCreative } from './overview.js';
import { sampleThumb } from './ww/sample.js';
import { WINDOWS, DEFAULT_WINDOW, windowOf, rangeOf, KINDS, adsPath, joinBest, tagsOf, fileName, ruleLine, answerLine, sampleBest } from './best-model.js';

let FRAME = null;
/* covers found in the background, by ad id ({} = Meta had none), and the windows already asked for */
const COVERS = new Map(), FILLING = new Set();
const param = k => { try { return new URLSearchParams(location.search).get(k); } catch { return null; } };
const setParam = (k, v) => { try { const u = new URL(location.href); v ? u.searchParams.set(k, v) : u.searchParams.delete(k); history.replaceState(history.state, '', u.pathname + u.search + u.hash); } catch {} };

const CSS = `
.ba-tools { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; margin: 0 0 12px; }
.ba-rule { margin: 0; color: var(--ink-2, inherit); font-size: 13px; line-height: 1.45; max-width: 70ch; }
.ba-foot { position: relative; z-index: 2; display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-top: 8px; }
.ba-tag { font-size: 11px; line-height: 1; padding: 4px 7px; border-radius: 999px; background: var(--fill-2, rgba(127,127,127,.14)); white-space: nowrap; }
.ba-dl { margin-left: auto; }
.ba-err { flex-basis: 100%; font-size: 12px; color: var(--bad, #c0392b); }
.ba-more { margin: 10px 0 0; font-size: 12px; opacity: .8; }
`;

const PAGE = {
  title: 'Best ads',
  /* its own window: the dates at the top do not apply here */
  controls: [],
  render(el, ctx) {
    cxStyles(); addStyles('ba-css', CSS);
    if (FRAME) FRAME.stop();
    if (!ctx.brand) { el.replaceChildren(h('div', { class: 'l7 cx' }, stateBox({ kind: 'empty', title: 'Pick a brand', text: 'Best ads shows one brand’s ads. Pick a brand at the top.' }))); return; }
    const win = windowOf(param('best_win') || DEFAULT_WINDOW).id;
    FRAME = pageFrame(el, { words: 'Finding the best ads', failTitle: 'Best ads did not load',
      read: fresh => readBest(ctx, win, fresh), draw: d => draw(el, ctx, d) });
    FRAME.run(false);
  },
  cleanup() { if (FRAME) FRAME.stop(); FRAME = null; },
};
export default PAGE;

async function readBest(ctx, win, fresh) {
  const today = localDate((ctx.brand && ctx.brand.tz) || 'America/Chicago');
  const range = rangeOf(win, today);
  let reads;
  if (isSample()) { const s = sampleBest(); reads = KINDS.map(k => ({ kind: k.id, data: s[k.id] })); }
  else reads = await Promise.all(KINDS.map(k => load(adsPath(ctx.brand.id, range, k.format), 'ah', { maxAge: 10 * 60e3, fresh })
    .then(r => ({ kind: k.id, data: r.data, error: r.error, asOf: r.asOf }))));
  const j = joinBest(reads);
  if (isSample()) [...j.videos, ...j.stills].forEach((a, i) => { a.thumb = sampleThumb(a, i).thumb; });
  if (j.failed.length === KINDS.length) throw new Error(String((reads[0].error && reads[0].error.message) || 'The ads did not answer'));
  /* Covers the list came without. Older ads need Meta looked up, which took over 30 seconds on Dartee (2026-12-13), so
     the page never waits on it: covers already found are used, the rest are asked for in the background and the page
     draws again from the saved reads when they land (once per brand and window). */
  const all = [...j.videos, ...j.stills];
  for (const a of all) { const c = COVERS.get(a.id); if (c) { a.thumb = a.thumb || c.thumb; a.headline = a.headline || c.headline; a.body = a.body || c.body; } }
  const need = isSample() ? [] : all.filter(a => !a.thumb && !COVERS.has(a.id)).map(a => a.id);
  const key = ctx.brand.id + ':' + win;
  if (need.length && !FILLING.has(key)) {
    FILLING.add(key);
    adCreatives(need).then(got => {
      let n = 0; got.forEach((c, id) => { if (c && c.thumb) { COVERS.set(id, c); n++; } });
      need.forEach(id => { if (!COVERS.has(id)) COVERS.set(id, {}); });
      if (n && FRAME && ctx.brand && ctx.brand.id + ':' + windowOf(param('best_win') || DEFAULT_WINDOW).id === key) FRAME.run(false);
    }).catch(() => {});
  }
  return { ...j, win, range, asOf: reads.map(r => r.asOf).filter(Boolean).sort().pop() || null };
}

function draw(el, ctx, d) {
  const src = [headSource({ id: 'triple_whale', name: 'Meta ads, Triple Whale sales', asOf: d.asOf ? new Date(d.asOf).toISOString() : null, error: null, shelf: SHELF.nightly })];
  ctx.setHead({ asOf: headAsOf(src), sources: src });
  const w = windowOf(d.win);
  const goal = d.goal != null ? d.goal : ctx.brand && +ctx.brand.target_cpa > 0 ? +ctx.brand.target_cpa : null;
  const pick = seg({ label: 'How far back', value: w.id, items: WINDOWS.map(x => ({ id: x.id, label: x.label })),
    onChange: id => { setParam('best_win', id === DEFAULT_WINDOW ? null : id); const s = el.querySelector('.ba-tools'); if (s) s.style.opacity = '.5'; PAGE.render(el, ctx); } });
  const parts = [
    ask('Which of our ads should we remake and hand to creators?', ['meta', 'tw']),
    h('div', { class: 'ba-tools' }, pick, h('p', { class: 'ba-rule' }, ruleLine(d, goal))),
  ];
  if (d.failed.length) parts.push(h('p', { class: 'ba-more' }, 'Some ads did not load (' + d.failed.join(', ') + '). Try again in a minute.'));
  if (d.noTw) parts.push(stateBox({ kind: 'empty', title: 'Needs Triple Whale', text: 'Best ads ranks ads by Triple Whale sales. Connect Triple Whale for this brand in Brand settings.' }));
  else {
    parts.push(section(ctx, 'Videos', d.videos, w), section(ctx, 'Stills', d.stills, w));
    if (d.missed) parts.push(h('p', { class: 'ba-more' }, d.missed + ' more had ' + d.minSales + '+ sales but cost more than ' + (d.line != null ? money(d.line) : 'the line') + ' a sale, so they are left off.'));
  }
  parts.push(howFold([
    'Sales are Triple Whale’s last click credit, the same as every other page here. Spend is Meta’s.',
    'An ad makes the list with at least ' + d.minSales + ' sales and a cost per sale no more than ' + d.mult + 'x the brand’s goal. 1.25x keeps every brand under break even, so nothing here lost money per sale.',
    'Ranked by sales, most first. Copies of the same creative (the same file in several ad sets, or relaunched) are added together and shown once.',
    'Warm audience: it ran to people who already know the brand (early access, past buyers, retargeting), so its cost per sale is better than a cold ad gets. Sale ad: its words name a sale or deal.',
    'Download saves the video file or the full size picture. A partnership video stays on the creator’s page, so ask the creator for it.',
  ]));
  return h('div', { class: 'l7 cx' }, ...parts);
}

function section(ctx, title, ads, w) {
  const c = card({ title, win: w.label, own: true,
    answer: ads.length ? ads.length + (title === 'Videos' ? ' video' : ' still') + (ads.length === 1 ? '' : 's') + ', most sales first.' : 'None made the list in this window.' });
  if (!ads.length) return c;
  c.append(adWall(ads.map(a => tile(ctx, a)), { label: title }));
  return c;
}

function tile(ctx, a) {
  const t = adTile({ ad: a,
    stats: [{ label: 'Sales', value: count(a.purchases) }, { label: 'Cost per sale', value: a.cpa != null ? money(a.cpa) : 'No data' }],
    play: a.video ? (ad, done) => videoPlayer(ad, { onClose: () => done() }) : null,
    onOpen: () => goCreative(ctx, 'what-works', { ad: a.id }) });
  const err = h('span', { class: 'ba-err', role: 'status' });
  const dl = btn('Download', { icon: 'download', onClick: async () => {
    err.textContent = ''; dl.disabled = true; const was = dl.lastChild.textContent; dl.lastChild.textContent = 'Getting file';
    try { await download(a); } catch (e) { err.textContent = (e && e.message) || 'Could not get the file.'; }
    dl.disabled = false; dl.lastChild.textContent = was;
  } });
  dl.classList.add('ba-dl');
  const foot = h('div', { class: 'ba-foot' },
    h('span', { class: 'ba-tag', title: 'Return on ad spend, Triple Whale sales over Meta spend' }, 'ROAS ' + ratio(a.roas)),
    h('span', { class: 'ba-tag' }, money(a.spend) + ' spent'),
    ...tagsOf(a).map(x => h('span', { class: 'ba-tag', title: x.why }, x.text)),
    dl, err);
  const body = t.querySelector('.l7-at-body');
  (body || t).append(foot);
  return t;
}

function save(url, name) {
  const l = document.createElement('a');
  l.href = url; l.download = name; l.rel = 'noopener'; document.body.appendChild(l); l.click(); l.remove();
}
/* The file behind an ad: the video's mp4 (Meta's signed link; when the browser cannot read it, it opens in a tab
   to save from there), or the full size still. */
async function download(a) {
  if (isSample()) throw new Error('Downloads work on real brands, not the sample.');
  if (a.video) {
    if (a.partnership) throw new Error('Partnership video: Meta keeps the file on the creator’s page. Ask the creator for it.');
    const r = await adVideo(a.id);
    const src = typeof r === 'string' ? r : r && r.src;
    if (!src && r && r.partnership) throw new Error('Partnership video: Meta keeps the file on the creator’s page. Ask the creator for it.');
    if (!src) throw new Error((r && r.reason) || 'Meta gave no file for this video.');
    const u = await mediaFile(src).catch(() => null);
    if (u) { save(u, fileName(a, 'mp4')); setTimeout(() => URL.revokeObjectURL(u), 4000); }
    else window.open(src, '_blank', 'noopener');
    return;
  }
  const u = await adOriginal(a.id);
  if (!u) throw new Error('Could not get the picture.');
  save(u, fileName(a, 'jpg'));
}
