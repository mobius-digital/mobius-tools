/* Where a number came from, and the attribution models. ids are the keys for the logos in icons.js (official
   brand marks, ICONS.md). */

import { APP_NAME } from './config.js';
import { settingNow, saveSetting } from './data.js';

export const SOURCES = {
  shopify: { id: 'shopify', name: 'Shopify' },
  triple_whale: { id: 'triple_whale', name: 'Triple Whale' },
  meta: { id: 'meta', name: 'Meta' },
  google: { id: 'google', name: 'Google' },
  tiktok: { id: 'tiktok', name: 'TikTok' },
  amazon: { id: 'amazon', name: 'Amazon' },
  klaviyo: { id: 'klaviyo', name: 'Klaviyo' },
  attentive: { id: 'attentive', name: 'Attentive' },
  pinterest: { id: 'pinterest', name: 'Pinterest' },
  snapchat: { id: 'snapchat', name: 'Snapchat' },
  google_analytics: { id: 'google_analytics', name: 'Google Analytics' },
  facebook: { id: 'facebook', name: 'Facebook' },
  instagram: { id: 'instagram', name: 'Instagram' },
  youtube: { id: 'youtube', name: 'YouTube' },
  x: { id: 'x', name: 'X' },
  app: { id: 'app', name: APP_NAME },
  mixed: { id: 'mixed', name: 'All ad platforms' },
};
/** A Source with its note: src('triple_whale', 'Shopify not synced for every day yet'). */
export const src = (id, note = null, name) => ({ id, name: name || (SOURCES[id] || SOURCES.app).name, note: note || null });

/* Attribution (section rule 4). The picker shows the same names whatever vendor sits behind it:
     First click, Last click, Triple Attribution, Triple Attribution + views, then each platform's own number
     (Meta, Google, TikTok, Snapchat, YouTube).
   It changes Sales, ROAS and CPA, never Ad spend. send: the model= value the reads take (profit worker hub.js
   MODELS: lastPlatformClick | fullFirstClick | fullLastClick | linear | linearAll | platform). A name with no send
   has no backing model yet: the picker shows it disabled with "Not connected". revenue / purchases: the fields read
   on a hub/paid row. Ids stay stable (saved settings, links): tw_pixel is Last click, the brand default. */
export const ATTRIBUTION_MODELS = [
  { id: 'tw_first', label: 'First click', logo: 'triple_whale', send: 'fullFirstClick', revenue: 'revenue', purchases: 'purchases', tw: true,
    use: 'Credit to the first ad clicked: which ads open the door.' },
  { id: 'tw_pixel', label: 'Last click', logo: 'triple_whale', send: 'lastPlatformClick', revenue: 'revenue', purchases: 'purchases', tw: true,
    use: 'The default. Credit to the last ad clicked on each platform.' },
  { id: 'tw_triple', label: 'Triple Attribution', logo: 'triple_whale', send: null, revenue: 'revenue', purchases: 'purchases', tw: true,
    use: 'Clicks and the pixel together.', note: 'Not connected' },
  { id: 'tw_triple_views', label: 'Triple Attribution + views', logo: 'triple_whale', send: null, revenue: 'revenue', purchases: 'purchases', tw: true,
    use: 'Triple Attribution plus ad views.', note: 'Not connected' },
  /* model=platform: the server answers revenue / purchases with the platform's own count (hub.js MODELS), in the
     series and in every prev block too. Spend is the same under every model. logo null: the page draws the
     platform's own (modelLogo). */
  { id: 'platform', label: 'Platform', logo: null, send: 'platform', revenue: 'revenue', purchases: 'purchases', tw: false,
    use: 'The platform’s own count, as its ads manager shows it.' },
  /* legacy ids a saved setting or an old link may still carry; never offered in the picker */
  { id: 'tw_last', label: 'Last click, any channel', logo: 'triple_whale', send: 'fullLastClick', revenue: 'revenue', purchases: 'purchases', tw: true, legacy: true,
    use: 'Credit to the last click on any channel.' },
  { id: 'tw_linear', label: 'Linear', logo: 'triple_whale', send: 'linear', revenue: 'revenue', purchases: 'purchases', tw: true, legacy: true,
    use: 'Credit split evenly across every click.' },
];
/** The platforms whose own number the picker lists, in order. reads: a read can answer model=platform for it. */
export const OWN_NUMBER_PLATFORMS = [
  { id: 'meta', reads: true }, { id: 'google', reads: true }, { id: 'tiktok', reads: true },
  { id: 'snapchat', reads: false }, { id: 'youtube', reads: false },
];
/** The picker's names, exactly, in order (rule 4). */
export const ATTRIBUTION_NAMES = ['First click', 'Last click', 'Triple Attribution', 'Triple Attribution + views', 'Meta', 'Google', 'TikTok', 'Snapchat', 'YouTube'];
export const DEFAULT_MODEL = 'tw_pixel';
const PLAT_PREFIX = 'platform_';
const ownOf = id => (typeof id === 'string' && id.startsWith(PLAT_PREFIX) ? id.slice(PLAT_PREFIX.length) : null);
/** The model for an id; an unknown id is the default (never the first in the list). platform_<id> is that
    platform's own number (the 'platform' model). */
export const modelOf = id => {
  const m = ATTRIBUTION_MODELS.find(x => x.id === id);
  if (m) return m;
  if (ownOf(id)) return { ...ATTRIBUTION_MODELS.find(x => x.id === 'platform'), platform: ownOf(id) };
  return ATTRIBUTION_MODELS.find(x => x.id === DEFAULT_MODEL);
};
/** True when a model has a read behind it (a disabled picker row otherwise). */
export const modelReady = id => !!modelOf(id).send;
/** The model label as a page prints it on a platform's page: 'Meta' for the platform's own model there. */
export const modelLabel = (id, platform) => {
  const own = id === 'platform' ? platform : ownOf(id);
  if (id === 'platform' || own) return (SOURCES[own] || { name: 'Platform' }).name;
  return modelOf(id).label;
};
/** The logo id for a model on a platform's page: the platform's own logo for its own count. */
export const modelLogo = (id, platform) => (id === 'platform' ? (SOURCES[platform] ? platform : 'mixed') : ownOf(id) || modelOf(id).logo);
/** A column header that names its model (rule 4: every ROAS or CPA column names its model): 'ROAS, Last click'. */
export const withModel = (label, id, platform) => `${label}, ${modelLabel(id, platform)}`;
/** Vendor-neutral labels (rule 4): 'Meta vs pixel', 'pixel sees 62% of orders'. */
export const vsPixel = platform => `${(SOURCES[platform] || { name: 'Platform' }).name} vs pixel`;
export const pixelSees = share => (share == null || !isFinite(share) ? 'pixel sees no orders yet' : `pixel sees ${Math.round(share * 100)}% of orders`);
/** What the picker changes, and what it never changes (rule 4). */
export const ATTRIBUTED_KEYS = Object.freeze(['sales', 'roas', 'cpa']);
export const NOT_ATTRIBUTED_KEYS = Object.freeze(['ad_spend', 'spend']);
/** True for a metric or column key the picker changes (credited sales, ROAS, CPA), never spend. */
export const attributed = key => !!key && !/spend/.test(key) && /(^|_)(sales|revenue|roas|cpa|purchases)$/.test(key) && key !== 'store_sales';

/** The picker rows in rule 4 order and names: the four click and pixel models, then each platform's own number.
    platform: the page's platform ('meta' on Meta), or null on a page that mixes platforms. brand: its connections
    decide what is connected. Each row: { id, label, logo, use, disabled, note }.
      On a platform's page its own row is the 'platform' model. Another platform's row, or a platform row on a
      mixed page, is disabled with "On its own page". Snapchat and YouTube have no read yet: "Not connected".
      Triple Attribution and + views have no backing model yet: "Not connected". */
export function pickerModels(platform = null, brand = null) {
  const c = brand && Array.isArray(brand.connections) ? brand.connections : null;
  const noTw = !!c && !c.includes('triple_whale');
  const click = ATTRIBUTION_MODELS.filter(m => !m.legacy && m.id !== 'platform').map(m => ({ id: m.id, label: m.label, logo: m.logo, use: m.use,
    disabled: !m.send || noTw, note: !m.send ? 'Not connected' : noTw ? 'No Triple Whale on this brand' : null }));
  const own = OWN_NUMBER_PLATFORMS.map(p => {
    const name = (SOURCES[p.id] || { name: p.id }).name;
    const linked = !c || c.includes(p.id);
    if (!p.reads || !linked) return { id: PLAT_PREFIX + p.id, label: name, logo: p.id, use: name + '’s own count.', disabled: true, note: 'Not connected' };
    if (platform === p.id) return { id: 'platform', label: name, logo: p.id, use: name + '’s own count, as its ads manager shows it.', disabled: false, note: null };
    return { id: PLAT_PREFIX + p.id, label: name, logo: p.id, use: name + '’s own count.', disabled: true, note: 'On its own page' };
  });
  return [...click, ...own];
}
/** The models for a picker on a platform's page (legacy ids left out). Kept for old callers; the picker rows come
    from pickerModels. */
export const modelsOn = (platform, list = ATTRIBUTION_MODELS) => list.filter(m => !m.legacy).map(m => ({ ...m, label: modelLabel(m.id, platform), logo: modelLogo(m.id, platform), disabled: !m.send }));

/** The model in use for this person. */
export function attribution() {
  const v = settingNow('attribution', DEFAULT_MODEL);
  const m = ATTRIBUTION_MODELS.find(x => x.id === v);
  return m && m.send ? v : DEFAULT_MODEL;
}
/** Save it and fire lx:attribution. */
export function setAttribution(id) {
  const k = ownOf(id) ? 'platform' : id;
  const m = ATTRIBUTION_MODELS.find(x => x.id === k);
  const v = m && m.send ? k : DEFAULT_MODEL;
  saveSetting('attribution', v);
  if (typeof window !== 'undefined' && window.dispatchEvent) { try { window.dispatchEvent(new CustomEvent('lx:attribution', { detail: v })); } catch {} }
  return v;
}
/** The models a brand can use: the platform's own only when the brand has no Triple Whale. */
export function modelsFor(brand) {
  const c = brand && brand.connections;
  if (Array.isArray(c) && !c.includes('triple_whale')) return { models: ATTRIBUTION_MODELS.filter(m => !m.tw), why: 'No Triple Whale on this brand, so only the platform’s own count.' };
  return { models: ATTRIBUTION_MODELS.filter(m => !m.legacy), why: null };
}
