/* The sample world (?sample=1) for Creative across every platform: the keys the shared fixtures lack, so every tab has
   believable numbers. Never used outside the sample world (reads.js checks isSample first).
     sampleGoogle(ads, groups, credit)  ids, impressions and Triple Whale per ad for the fixture's Google ads (the fixture
                                        predates the per ad credit), plus a Google test ad group
     samplePrevRows(rows)               the period before: each ad's spend and sales moved by its own steady factor, so a
                                        change pill is never Flat on every row
     samplePaidPrev(rows)               a platform row with no period before gets one */

const rnd = seed => { let x = 0; for (const c of String(seed)) x = (x * 31 + c.charCodeAt(0)) >>> 0; return () => ((x = (x * 1664525 + 1013904223) >>> 0) / 2 ** 32); };
const r2 = v => Math.round(v * 100) / 100;

/* two extra ads in a Google test ad group, so Tests has a Google row */
const EXTRA = [
  { name: 'Wedges RSA, price first', type: 'RESPONSIVE_SEARCH_AD', campaign: 'Search | Wedges', ad_group: 'Test | Price vs spin headlines', headlines: [{ text: 'Milled Wedges From $129' }, { text: 'Free Fitting on Every Order' }], strength: 'GOOD', spend: 410, clicks: 236, conversions: 9, value: 860 },
  { name: 'Wedges RSA, spin first', type: 'RESPONSIVE_SEARCH_AD', campaign: 'Search | Wedges', ad_group: 'Test | Price vs spin headlines', headlines: [{ text: 'Spin That Stops on a Dime' }, { text: 'Milled Face, Built in Michigan' }], strength: 'AVERAGE', spend: 380, clicks: 198, conversions: 5, value: 470 },
];
/* Triple Whale credit per Google ad: under Google's own count, as in real accounts (about 0.7 to 0.95 of it) */
export function sampleGoogle(ads = [], groups = [], credit = null) {
  const list = [...(ads || []), ...EXTRA].map((a, i) => {
    const r = rnd('g' + (a.name || i));
    const clicks = +a.clicks || 0;
    return { ...a, id: a.id || String(880001 + i), impressions: a.impressions || Math.round(clicks / (0.035 + r() * 0.05)) };
  });
  const grp = (groups || []).map((g, i) => { const r = rnd('ag' + (g.name || i)); return { ...g, id: g.id || String(990001 + i), impressions: g.impressions || Math.round((+g.clicks || 0) / (0.011 + r() * 0.01)) }; });
  const byAd = credit && credit.byAd ? credit.byAd : new Map(list.filter(a => +a.spend > 0).map(a => {
    const r = rnd('c' + a.id), f = 0.7 + r() * 0.25;
    return [String(a.id), { revenue: r2((+a.value || 0) * f), purchases: Math.round((+a.conversions || 0) * f) }];
  }));
  return { ads: list, groups: grp, byAd };
}

/** The period before for the sample ad rows: each row's spend and sales scaled by its own factor (0.65 to 1.25). */
export function samplePrevRows(rows = []) {
  return rows.map(x => {
    const f = 0.65 + rnd('p' + x.key)() * 0.6, g = 0.6 + rnd('q' + x.key)() * 0.7;
    const spend = x.spend != null ? r2(x.spend * f) : null, revenue = x.revenue != null ? r2(x.revenue * g) : null;
    const purchases = x.purchases != null ? Math.round(x.purchases * g) : null;
    return { ...x, spend, revenue, purchases, roas: revenue != null && spend ? revenue / spend : null, cpa: purchases ? spend / purchases : null };
  });
}

/** A platform row with no period before gets one (about a tenth under now), so its pill reads. */
export function samplePaidPrev(rows = []) {
  return rows.map(r => (r && r.prev_spend == null && +r.spend > 0 ? { ...r, prev_spend: Math.round(r.spend * 0.9), prev_revenue: r.revenue != null ? Math.round(r.revenue * 0.88) : null } : r));
}
