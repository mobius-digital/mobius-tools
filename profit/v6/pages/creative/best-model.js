/* Creative > Best ads: the pure parts (no DOM, no reads), so tests/best-ads.mjs can check them.
   The rule is Cole's (2026-12-11) and the server applies it (account-health adRows, sort=best): the most Triple Whale
   sales (last click), at least 10 of them, at no more than 1.25x the brand's goal cost per sale. Copies of one
   creative count once. This file only picks the window, joins the reads and words the page. */

/* Best ads keeps its own window: "what has worked" is a year, not the 30 days the rest of Creative opens on. */
export const WINDOWS = [
  { id: '30', label: '30 days', days: 30 },
  { id: '90', label: '90 days', days: 90 },
  { id: '365', label: '12 months', days: 365 },
  { id: 'all', label: 'All time', days: null },
];
export const DEFAULT_WINDOW = '365';
export const ALL_TIME_FROM = '2015-01-01';
export const windowOf = id => WINDOWS.find(w => w.id === String(id)) || WINDOWS.find(w => w.id === DEFAULT_WINDOW);

const d0 = s => new Date(s + 'T12:00:00Z');
const ymd = d => d.toISOString().slice(0, 10);
/** { from, to } for a window ending yesterday (today is never complete). today: 'YYYY-MM-DD' in the brand's time zone. */
export function rangeOf(id, today) {
  const w = windowOf(id);
  const y = d0(today); y.setUTCDate(y.getUTCDate() - 1);
  const to = ymd(y);
  if (!w.days) return { from: ALL_TIME_FROM, to };
  const f = d0(to); f.setUTCDate(f.getUTCDate() - (w.days - 1));
  return { from: ymd(f), to };
}

/* The three reads, one per kind, so a long video list cannot push every still out of the 40 the server sends. */
export const KINDS = [
  { id: 'video', format: 'video', group: 'videos' },
  { id: 'static', format: 'static', group: 'stills' },
  { id: 'carousel', format: 'carousel', group: 'stills' },
];
/** The /api/ads address for one kind. */
export function adsPath(act, range, format) {
  return '/api/ads?act=' + encodeURIComponent(act) + '&from=' + range.from + '&to=' + range.to
    + '&sort=best&limit=40&attr=lastPlatformClick&format=' + format;
}

const okN = v => v !== null && v !== undefined && v !== '' && isFinite(+v);
/** One server row as the card's ad. */
export function adOf(a = {}) {
  const media = a.media_type || (a.is_video ? 'video' : 'image');
  return {
    id: String(a.ad_id), name: a.name || String(a.ad_id), mediaType: media, video: media === 'video',
    thumb: a.thumb || a.image || a.cover || null, headline: a.headline || null, body: a.body || null,
    purchases: okN(a.purchases) ? +a.purchases : 0, cpa: okN(a.cpa) ? +a.cpa : null, roas: okN(a.roas) ? +a.roas : null,
    spend: okN(a.spend) ? +a.spend : 0, copies: +a.copies || 1, partnership: !!a.partnership,
    adset: a.adset_name || a.adset || null, campaign: a.campaign_name || a.campaign || null,
  };
}

/** The reads joined: { videos, stills, missed, creatives, line, mult, minSales, basis, noTw, failed }.
    reads: [{ kind, data, error }] in KINDS order. A failed kind is named in failed, never shown as no ads. */
export function joinBest(reads = []) {
  const out = { videos: [], stills: [], missed: 0, creatives: 0, line: null, goal: null, mult: 1.25, minSales: 10, basis: null, noTw: false, failed: [] };
  for (const r of reads) {
    const k = KINDS.find(x => x.id === r.kind);
    if (!k) continue;
    if (!r.data) { out.failed.push(k.id); continue; }
    const d = r.data;
    if (d.attr_missing) out.noTw = true;
    if (okN(d.target_cpa) && +d.target_cpa > 0) out.goal = +d.target_cpa;
    const b = d.best || null;
    if (b) {
      out.missed += +b.missed_on_cost || 0; out.creatives += +b.creatives || 0;
      if (okN(b.cpa_line)) out.line = +b.cpa_line;
      if (okN(b.cpa_mult)) out.mult = +b.cpa_mult;
      if (okN(b.min_sales)) out.minSales = +b.min_sales;
      if (b.basis) out.basis = b.basis;
    }
    out[k.group].push(...(d.ads || []).map(adOf));
  }
  const bySales = (a, b) => b.purchases - a.purchases || (a.cpa ?? 1e9) - (b.cpa ?? 1e9);
  out.videos.sort(bySales); out.stills.sort(bySales);
  return out;
}

/* Tags: words in the ad, never guesses. A sale ad says its deal (remake it with today's offer); a warm ad ran to people
   who already knew the brand, which is why its cost per sale looks better than a cold ad would get. */
const SALE = /\b(bogo|black friday|cyber monday|cyber week|\d+\s*% off|half off|sale|free (belt|hat|gift|shipping)|buy one|get one free|b1g1)\b/i;
const WARM = /\b(warm|early access|retarget\w*|past buyers?|visitors|engagers|giveaway entrants|vip|klaviyo)\b/i;
export const isSale = a => SALE.test([a.headline, a.body, a.name].filter(Boolean).join(' '));
export const isWarm = a => WARM.test([a.adset, a.campaign, a.name].filter(Boolean).join(' '));
export function tagsOf(a) {
  const t = [];
  if (a.copies > 1) t.push({ id: 'copies', text: a.copies + ' copies', why: 'The same creative ran as ' + a.copies + ' ads. Their sales and spend are added together here.' });
  if (isWarm(a)) t.push({ id: 'warm', text: 'Warm audience', why: 'Ran to people who already know the brand, so its cost per sale is lower than a cold ad would get. Good for ideas, not a bar to hold new ads to.' });
  if (isSale(a)) t.push({ id: 'sale', text: 'Sale ad', why: 'Sells a sale or offer. Remake it with the current offer.' });
  if (a.partnership) t.push({ id: 'partner', text: 'Partnership', why: 'Runs on the creator’s page. Meta keeps the video file there, so ask the creator for it.' });
  return t;
}

/** A file name from the ad's name: letters, digits, spaces, dots and dashes, at most 80. */
export function fileName(a, ext) {
  const base = String(a.name || a.id || 'ad').replace(/[^\w .-]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
  return (base || String(a.id || 'ad')) + '.' + ext;
}

const $ = v => '$' + Math.round(+v).toLocaleString('en-US');
/** The one line under the window picker. goal: the brand's goal cost per sale (or null). */
export function ruleLine(j, goal) {
  if (j.noTw) return 'Best ads ranks on Triple Whale sales, and this brand has no Triple Whale yet.';
  const base = j.basis === 'target_cpa' && goal ? j.mult + 'x the ' + $(goal) + ' goal' : 'no goal set, so ' + j.mult + 'x what a sale costs today';
  return j.line != null
    ? 'The most sales, at least ' + j.minSales + ', at no more than ' + $(j.line) + ' a sale (' + base + '). Copies of one creative count once.'
    : 'The most sales, at least ' + j.minSales + '. No sales in this window to set the cost line on.';
}
/** The answer line at the top. */
export function answerLine(j, winLabel) {
  const n = j.videos.length + j.stills.length;
  if (j.noTw) return 'No list yet: it needs Triple Whale sales.';
  if (!n) return 'No ad cleared the bar in the last ' + winLabel.toLowerCase() + '. Try a longer window.';
  const parts = [j.videos.length ? j.videos.length + ' video' + (j.videos.length === 1 ? '' : 's') : null, j.stills.length ? j.stills.length + ' still' + (j.stills.length === 1 ? '' : 's') : null].filter(Boolean);
  return parts.join(' and ') + ' made the list' + (winLabel === 'All time' ? ' of all time.' : ' in the last ' + winLabel.toLowerCase() + '.');
}

/* The sample world (Northlake): a few cards so the page draws without a server. */
export function sampleBest() {
  const ad = (id, name, media, purchases, cpa, extra = {}) => ({ ad_id: id, name, media_type: media, purchases, cpa, spend: purchases * cpa, roas: 98 / cpa, copies: 1, ...extra });
  const page = (format, ads) => ({ ads, attr: 'lastPlatformClick', attr_missing: false, best: { min_sales: 10, cpa_mult: 1.25, cpa_line: 59, basis: 'target_cpa', creatives: 120, missed_on_cost: format === 'video' ? 3 : 2 } });
  return {
    video: page('video', [ad('s1', 'Holiday 20% Off | UGC', 'video', 73, 50, { headline: 'Holiday 20% off' }), ad('s2', 'Range day UGC', 'video', 52, 41, { copies: 3 }), ad('s3', 'Founder story', 'video', 22, 51)]),
    static: page('static', [ad('s4', 'One club. Thousands of fans.', 'image', 44, 46), ad('s5', 'Early access | Warm', 'image', 28, 21, { adset: 'Early access | Warm' }), ad('s6', 'Gift guide still', 'image', 15, 57)]),
    carousel: page('carousel', []),
  };
}
