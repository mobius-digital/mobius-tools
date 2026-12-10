/* All brands > Best sends and ads: the ranking (no DOM, no network). Every brand's Meta ads and Klaviyo campaign sends
   for the same span, ranked across brands by the sales each was credited with. tests/best.mjs.
     bestAds(perBrand, { top })    perBrand: [{ brand, rows (metrics.js ads()), state, note }]
     bestSends(perBrand, { top })  perBrand: [{ brand, model (email campaignsModel), state, note }]
   A brand whose read failed is listed in `missed` with the reason, never counted as zero. */

export const SPANS = [{ id: '7', label: 'Last 7 days', preset: '7d' }, { id: '30', label: 'Last 30 days', preset: '30d' }];
/** ?days=30 | 7 (default 7) */
export const spanFrom = q => SPANS.find(s => s.id === new URLSearchParams(String(q || '')).get('days')) || SPANS[0];
const okN = v => v !== null && v !== undefined && v !== '' && isFinite(+v);
const slugOf = b => encodeURIComponent(b.slug || b.id);
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const shortDay = d => MON[+String(d).slice(5, 7) - 1] + ' ' + +String(d).slice(8, 10);
/** More than one currency among the ranked rows: the sort is on each brand's own numbers, so the page says so. */
export const mixedCurrency = rows => new Set(rows.map(r => r.cur)).size > 1;

/** The best Meta ads across every brand: credited sales first, then ROAS. Ads with no credited sale are left out. */
export function bestAds(perBrand = [], { top = 12 } = {}) {
  const missed = [], all = [];
  for (const p of perBrand) {
    if (!p || !p.brand) continue;
    if (p.state === 'error') { missed.push({ name: p.brand.name, why: p.note || 'Meta did not answer' }); continue; }
    for (const a of p.rows || []) {
      if (!okN(a.revenue) || +a.revenue <= 0) continue;
      all.push({ id: String(a.id), brand: p.brand.name, brandId: p.brand.id, cur: p.brand.currency || 'USD', name: a.name || 'Unnamed ad', thumb: a.thumb || null,
        video: a.mediaType === 'video' || !!a.videoUrl, sales: +a.revenue, spend: okN(a.spend) ? +a.spend : null, orders: okN(a.purchases) ? +a.purchases : null,
        roas: okN(a.roas) ? +a.roas : null, href: '#/brand/' + slugOf(p.brand) + '/ads/meta?ad=' + encodeURIComponent(String(a.id)) });
    }
  }
  all.sort((a, b) => b.sales - a.sales || (b.roas || 0) - (a.roas || 0));
  return { rows: all.slice(0, top), count: all.length, missed };
}

/** The best email and text campaign sends across every brand, by Klaviyo's sales for the send. Sends whose results
    Klaviyo did not return are left out (never ranked as $0). A brand with no Klaviyo key is listed as not connected. */
export function bestSends(perBrand = [], { top = 8 } = {}) {
  const missed = [], all = [];
  for (const p of perBrand) {
    if (!p || !p.brand) continue;
    const m = p.model;
    if (!m || m.error) { missed.push({ name: p.brand.name, why: m && m.noKey ? 'Klaviyo is not connected' : (m && m.error) || p.note || 'Klaviyo did not answer' }); continue; }
    /* results Klaviyo did not return, and sends older than the newest 60 it lists, are said, never dropped quietly */
    if (m.reason) missed.push({ name: p.brand.name, why: (m.sent || []).every(r => r.notRead) ? 'Klaviyo did not return results' : 'Klaviyo did not return results for its texts' });
    if (m.covered === false && m.coverFrom) missed.push({ name: p.brand.name, why: 'only sends since ' + shortDay(m.coverFrom) + ' counted, Klaviyo lists the newest 60' });
    for (const r of m.sent || []) {
      if (r.notRead || !okN(r.sales) || +r.sales <= 0) continue;
      all.push({ id: String(r.id), messageId: r.message_id || r.id, brand: p.brand.name, brandId: p.brand.id, brandRef: p.brand, cur: p.brand.currency || 'USD',
        name: r.subject || r.name || 'Untitled send', channel: r.channel === 'sms' ? 'sms' : 'email', sent: r.sent || null,
        sales: +r.sales, orders: okN(r.orders) ? +r.orders : null, recipients: okN(r.recipients) ? +r.recipients : null,
        perPerson: okN(r.recipients) && +r.recipients > 0 ? +r.sales / +r.recipients : null,
        href: '#/brand/' + slugOf(p.brand) + '/email/campaigns?send=' + encodeURIComponent(String(r.id)) });
    }
  }
  all.sort((a, b) => b.sales - a.sales || (b.perPerson || 0) - (a.perPerson || 0));
  return { rows: all.slice(0, top), count: all.length, missed };
}

/** "Lucky Golf has 4 of the 12 best ads." The words follow who leads: one brand with all of them, a tie, or one lead. */
export function leaderLine(rows, what) {
  if (!rows.length) return null;
  const by = new Map();
  rows.forEach(r => by.set(r.brand, (by.get(r.brand) || 0) + 1));
  const list = [...by.entries()].sort((a, b) => b[1] - a[1]);
  const [name, n] = list[0], N = rows.length, many = what + (N === 1 ? '' : 's');
  if (list.length === 1) return N === 1 ? name + ' has the top ' + what + '.' : 'All ' + N + ' best ' + many + ' are ' + name + '\u2019s.';
  if (n < 2) return rows[0].brand + ' has the top ' + what + '; no brand has more than one.';
  const tied = list.filter(x => x[1] === n).map(x => x[0]);
  if (tied.length > 1) return tied.slice(0, -1).join(', ') + ' and ' + tied[tied.length - 1] + ' have ' + n + ' each of the ' + N + ' best ' + many + '.';
  return name + ' has ' + n + ' of the ' + N + ' best ' + many + '.';
}
