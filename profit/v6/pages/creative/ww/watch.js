/* Creative > What works, the new look: the fatigue watch list (pure parts, no DOM, no network; tests/whatworks.mjs).
   Triple Whale's Creative Pulse watches every ad over a spend floor; this does the same: EVERY ad with $50+ spend in the
   window (not the 12 biggest), read in batches of 50 ads a read (GET /api/hub/ad-days-each, metrics.adDaysEach).
     watchPick(ads, min)        the ads to watch: spend at or over the floor, biggest first
     chunk(list, n)             batches for the reads
     watchRow(ad, days, to)     one read ad: the fade read (model.js fadeRead / fadeState) and its 14 day lines
     watchSummary(rows, ads, min)  counts and the share of spend; an unread ad is never counted, fading or not
     verdict(row, goals)        the plain words: fatigue only ever says Refresh, never Cut; above goal (or the main ad of
                                a working ad set, ad set first) it says keep it running
     sortWatch(rows, by)        'spend' or 'drop' (how much CTR fell, most first; unjudged rows last) */

import { fadeRead, fadeState, goalState } from './model.js';
import { AD_DAYS_EACH_MAX } from '../../../metrics.js';

export const WATCH_MIN = 50;
export const MIN_OPTIONS = [50, 100, 250, 500, 1000];
export const WATCH_CHUNK = AD_DAYS_EACH_MAX;
export const WATCH_PARALLEL = 2;
export const WATCH_DAYS = 14;
export const WATCH_FIRST = 20;

const ok = v => v != null && v !== '' && isFinite(+v);
const shift = (iso, n) => { const t = new Date(iso + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };

/** Every ad at or over the spend floor (never under $50: the reads cover $50 and up once). Biggest first. */
export function watchPick(ads, min = WATCH_MIN) {
  const floor = Math.max(WATCH_MIN, ok(min) ? +min : WATCH_MIN);
  return (ads || []).filter(a => a && ok(a.spend) && +a.spend >= floor).slice().sort((a, b) => b.spend - a.spend);
}
export function chunk(list, n = WATCH_CHUNK) {
  const out = [];
  for (let i = 0; i < (list || []).length; i += n) out.push(list.slice(i, i + n));
  return out;
}

/** The 14 days ending at `to` as two lines (null where the ad had no row that day). */
export function lines(days, to) {
  const by = new Map((days || []).map(d => [d.date, d]));
  const dates = Array.from({ length: WATCH_DAYS }, (_, i) => shift(to, i - (WATCH_DAYS - 1)));
  const pick = (d, k) => (d && ok(d[k]) ? +d[k] : null);
  return { dates, ctr: dates.map(x => pick(by.get(x), 'ctr')), frequency: dates.map(x => pick(by.get(x), 'frequency')) };
}

/** One read ad. days: [{ date, impressions, reach, clicks, ctr, frequency }] ([] = read, nothing ran). */
export function watchRow(ad, days, to) {
  const read = fadeRead(days || [], to);
  return { ad, read, state: fadeState(read), lines: lines(days, to), failed: false };
}
export const failedRow = (ad, note = null) => ({ ad, read: null, state: 'failed', lines: null, failed: true, note });

/** The tile and the progress line, over the ads at or over `min`. Only rows that came back count:
    -> { watched, read, judged, fading, close, few, failed, unread, done, share, fadingSpend } */
export function watchSummary(rows, ads, min = WATCH_MIN) {
  const watched = watchPick(ads, min);
  const ids = new Set(watched.map(a => String(a.id)));
  const mine = (rows || []).filter(r => r && r.ad && ids.has(String(r.ad.id)));
  const n = s => mine.filter(r => r.state === s).length;
  const failed = n('failed'), few = n('few');
  const read = mine.length - failed;
  const fading = mine.filter(r => r.state === 'fading');
  const total = (ads || []).reduce((t, a) => t + (ok(a && a.spend) ? +a.spend : 0), 0);
  const fadingSpend = fading.reduce((t, r) => t + (+r.ad.spend || 0), 0);
  return { watched: watched.length, read, judged: read - few, fading: fading.length, close: n('close'), few, failed,
    unread: watched.length - mine.length, done: mine.length >= watched.length, share: total > 0 ? fadingSpend / total : null, fadingSpend };
}

/** The ad is the main ad of its ad set (biggest share, or half the set's spend) and the set meets goal. */
export function mainOfWorkingSet(ad, goals) {
  if (!ad || !goals) return false;
  const main = ad.setRank === 1 || (ok(ad.setShare) && +ad.setShare >= 0.5);
  const s = ad.adset;
  if (!main || !s) return false;
  return (ok(goals.roas) && ok(s.roas) && +s.roas >= goals.roas) || (goals.measure === 'cpa' && ok(goals.cpa) && ok(s.cpa) && +s.cpa <= goals.cpa);
}

/** The words for a row. -> { action: 'refresh'|'watch'|null, text }. Never Cut: fatigue is about the creative wearing
    out, and the cut call belongs to the daily ad calls on cost. */
export function verdict(row, goals) {
  if (!row) return { action: null, text: '' };
  if (row.state === 'failed') return { action: null, text: row.note === 'Not read' ? 'Not read.' : 'Could not read the days.' };
  if (row.state === 'few') return { action: null, text: 'Not enough recent days to judge.' };
  if (row.state === 'close') return { action: 'watch', text: 'Watch: CTR is slipping. Nothing to change yet.' };
  if (row.state !== 'fading') return { action: null, text: '' };
  const base = 'Refresh: make a new version.';
  if (row.ad.obj === 'leads') return { action: 'refresh', text: base };
  const g = goalState(row.ad, goals);
  if (g === 'meeting') return { action: 'refresh', text: base + ' Still above goal, keep it running.' };
  if (mainOfWorkingSet(row.ad, goals)) return { action: 'refresh', text: base + ' Main ad of a working ad set, keep it running.' };
  if (g === 'under') return { action: 'refresh', text: base + ' Under goal too; the daily ad calls decide if it stays.' };
  return { action: 'refresh', text: base };
}

/** Fold a burst of batch answers into one draw. take(rows) keeps the newest rows at once; draw() runs once per burst on a
    timer (never requestAnimationFrame, which a hidden tab never runs). -> paint(rows) */
export function paintLater(take, draw, wait = (f, ms) => setTimeout(f, ms), ms = 30) {
  let pending = false;
  return rows => {
    take(rows);
    if (pending) return;
    pending = true;
    wait(() => { pending = false; draw(); }, ms);
  };
}

/** Sort a copy: 'spend' biggest first; 'drop' the biggest CTR fall first, rows with no read last (by spend). */
export function sortWatch(rows, by = 'spend') {
  const sp = (a, b) => (b.ad.spend || 0) - (a.ad.spend || 0);
  if (by !== 'drop') return (rows || []).slice().sort(sp);
  const drop = r => (r.read && ok(r.read.ctr) ? +r.read.ctr : null);
  return (rows || []).slice().sort((a, b) => {
    const x = drop(a), y = drop(b);
    if (x == null && y == null) return sp(a, b);
    if (x == null) return 1;
    if (y == null) return -1;
    return x - y;
  });
}
