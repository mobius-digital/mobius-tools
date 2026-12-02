/* MANY ADS, EACH DAY BY DAY (2026-12-02, v7 Creative > What works, the fatigue watch list). GET /api/hub/ad-days-each
   ?act=<brand>&ads=<id,id,...>&to=YYYY-MM-DD&days=14. /api/hub/ad-days SUMS the ads it is given (one creative's ads as
   one line), so a watch list of 137 ads needed 137 reads. This answers up to EACH_MAX ads per read, each ad on its own:
   Meta delivery only (spend, impressions, reach, link clicks) for the `days` days ending at `to`, one D1 query. No
   Triple Whale credit: fatigue is CTR and frequency, and the page already has each ad's results from /api/hub/creative.
   An asked ad with no delivery rows comes back as [] (read, nothing ran), never missing, so the page can tell a read ad
   from an unread one. Not ported to the engine; v6 reads it straight from this worker. */
import { metaOf } from './brandids.js';

export const EACH_MAX = 50;
export const EACH_DAYS = 14;
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const num = v => (v == null || !isFinite(+v) ? 0 : +v);
const shift = (iso, n) => { const t = new Date(iso + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };

/** The ask, checked. -> { ids, from, to, days } or { error } (an ask over EACH_MAX ads is refused, never cut short). */
export function eachAsk(params, today) {
  const raw = String(params.get('ads') || '').split(',').map(x => x.trim()).filter(Boolean);
  const ids = [...new Set(raw.filter(x => /^\d{5,25}$/.test(x)))];
  if (!ids.length) return { error: 'ads is required' };
  if (ids.length > EACH_MAX) return { error: `at most ${EACH_MAX} ads per read` };
  const d = Math.round(+params.get('days'));
  const days = Number.isFinite(d) && d >= 7 && d <= 28 ? d : EACH_DAYS;
  const t = params.get('to');
  const real = ISO.test(t || '') && !Number.isNaN(Date.parse(t + 'T12:00:00Z')) && new Date(t + 'T12:00:00Z').toISOString().slice(0, 10) === t;
  const to = real && (!today || t <= today) ? t : today;
  return { ids, to, from: shift(to, -(days - 1)), days };
}

/** D1 rows ({ ad_id, date, spend, impr, reach, clicks }) -> { <id>: [{ date, spend, impressions, reach, clicks }] }, every
    asked id present, days oldest first. */
export function eachShape(rows, ids) {
  const out = Object.fromEntries(ids.map(id => [id, []]));
  for (const r of rows || []) {
    const k = String(r.ad_id);
    if (!out[k]) continue;
    out[k].push({ date: r.date, spend: num(r.spend), impressions: num(r.impr), reach: num(r.reach), clicks: num(r.clicks) });
  }
  for (const k of Object.keys(out)) out[k].sort((a, b) => (a.date < b.date ? -1 : 1));
  return out;
}

/** One read: one D1 query for every asked ad. */
export async function adDaysEach(env, a, ask) {
  const IN = ask.ids.map((_, i) => `?${i + 4}`).join(',');
  const { results } = await env.DB.prepare(`SELECT d.ad_id, d.date, SUM(d.spend) spend, SUM(d.impressions) impr, SUM(d.reach) reach, SUM(d.link_clicks) clicks
    FROM ad_daily d WHERE d.act_id IN ${metaOf(1)} AND d.date BETWEEN ?2 AND ?3 AND d.ad_id IN (${IN}) GROUP BY d.ad_id, d.date`)
    .bind(a.act_id, ask.from, ask.to, ...ask.ids).all();
  return { act_id: a.act_id, from: ask.from, to: ask.to, days: ask.days, asked: ask.ids, ads: eachShape(results, ask.ids) };
}
