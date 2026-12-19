/**
 * Where a visit came from, read from the page's kept query keys and the referrer host (own tracking PR 2).
 * KEEP_KEYS MUST equal the pixel's list (profit/extensions/locus-pixel/src/core.js) and the embed's
 * (profit/extensions/locus-embed/assets/locus-embed.js); test-tags.mjs reads all three files.
 */
export const KEEP_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'lc_src', 'lc_adid', 'lc_asid',
  'lc_cid', 'lc_pl', 'lc_nw', 'lc_dev', 'tw_source', 'tw_adid', 'fbclid', 'gclid', 'gbraid', 'wbraid', 'ttclid', 'msclkid'];

/** Only the kept keys, each a short string. Run on every payload in the worker too: the browser is not trusted. */
export function keepOnly(q) {
  const out = {};
  if (!q || typeof q !== 'object') return out;
  for (const k of KEEP_KEYS) if (q[k] != null && q[k] !== '') out[k] = String(q[k]).slice(0, 200);
  return out;
}

/** The same words as twPlatform in account-health/worker/src/worker.js, so our rows line up with Triple Whale's. */
export function platformOf(source) {
  const s = String(source || '').toLowerCase().trim();
  if (!s || /\{\{.*\}\}/.test(s) || s === 'direct') return null; // an unfilled ad macro ({{site_source_name}}) or Shopify's "direct" is no platform
  if (s.includes('facebook') || s.includes('instagram') || s.includes('meta') || s === 'fb' || s === 'ig') return 'meta';
  if (s.includes('google') || s.includes('youtube')) return 'google';
  if (s.includes('tiktok')) return 'tiktok';
  if (s.includes('pinterest')) return 'pinterest';
  if (s.includes('bing') || s.includes('microsoft')) return 'bing';
  return s.slice(0, 40);
}

const PAID_MEDIUMS = new Set(['paid', 'cpc', 'ppc', 'paid_social', 'paidsocial']);
const SEARCH_HOSTS = /(^|\.)(google|bing|duckduckgo|yahoo|ecosia|baidu|yandex)\./;
const SOCIAL_HOSTS = /(^|\.)(facebook|instagram|fb|tiktok|pinterest|youtube|twitter|x|t|linkedin|reddit|snapchat|threads)\.(com|net|co|me)$/;
const digits = v => (/^\d{6,20}$/.test(String(v || '')) ? String(v) : null);

/**
 * classify(q, refHost) -> { channel, platform, campaign_id, adset_id, ad_id, click_id_type, click_id }
 *   ad id:    lc_adid, else tw_adid, else utm_content when it is 6 to 20 digits and the source is a paid one.
 *   platform: lc_src, else the click id, else the utm_source word.
 *   channel:  paid when there is an ad id, a Google click id, or a paid utm_medium; else email, sms, organic_search,
 *             organic_social, referral or direct. A bare fbclid with no ad id and no paid medium is organic_social.
 */
export function classify(q = {}, refHost = null) {
  const src = String(q.utm_source || '').toLowerCase();
  const med = String(q.utm_medium || '').toLowerCase();
  let click_id_type = null, click_id = null;
  for (const [k, t] of [['gclid', 'gclid'], ['gbraid', 'gbraid'], ['wbraid', 'wbraid'], ['fbclid', 'fbclid'], ['ttclid', 'ttclid'], ['msclkid', 'msclkid']]) {
    if (q[k]) { click_id_type = t; click_id = String(q[k]).slice(0, 200); break; }
  }
  const clickPlatform = { gclid: 'google', gbraid: 'google', wbraid: 'google', fbclid: 'meta', ttclid: 'tiktok', msclkid: 'bing' }[click_id_type] || null;
  const platform = platformOf(q.lc_src) || clickPlatform || platformOf(q.tw_source) || platformOf(q.utm_source);
  const paidMedium = PAID_MEDIUMS.has(med);
  const paidSource = paidMedium || !!q.lc_src || !!q.tw_source || ['gclid', 'gbraid', 'wbraid', 'ttclid', 'msclkid'].includes(click_id_type);
  const ad_id = digits(q.lc_adid) || digits(q.tw_adid) || (paidSource ? digits(q.utm_content) : null);
  const googleClick = ['gclid', 'gbraid', 'wbraid'].includes(click_id_type);
  let channel;
  if (ad_id || googleClick || paidMedium) channel = 'paid';
  else if (/^(email|e-mail|klaviyo)/.test(med) || src === 'klaviyo' || src === 'email') channel = 'email';
  else if (med === 'sms' || src === 'sms' || src === 'attentive' || src === 'postscript') channel = 'sms';
  else if (click_id_type === 'fbclid' || click_id_type === 'ttclid' || (refHost && SOCIAL_HOSTS.test(String(refHost).toLowerCase()))) channel = 'organic_social';
  else if (refHost && SEARCH_HOSTS.test(String(refHost).toLowerCase())) channel = 'organic_search';
  else if (src || refHost) channel = 'referral';
  else channel = 'direct';
  return {
    channel, platform: platform || null,
    campaign_id: digits(q.lc_cid), adset_id: digits(q.lc_asid), ad_id, click_id_type, click_id,
  };
}

/** The host of a "host/path" referrer string the pixel sends. */
export const refHostOf = r => (r ? String(r).split('/')[0].toLowerCase().slice(0, 200) || null : null);
