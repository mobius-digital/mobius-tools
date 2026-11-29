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

/* send: the model= value the workers take. revenue / purchases: the fields read on a hub/paid row. */
export const ATTRIBUTION_MODELS = [
  { id: 'tw_pixel', label: 'Triple Whale pixel', logo: 'triple_whale', send: 'lastPlatformClick', revenue: 'revenue', purchases: 'purchases', tw: true,
    use: 'The default. Triple Whale credits the last ad clicked on that platform.' },
  { id: 'tw_first', label: 'First click', logo: 'triple_whale', send: 'fullFirstClick', revenue: 'revenue', purchases: 'purchases', tw: true,
    use: 'Which ads open the door: credit to the first click.' },
  { id: 'tw_last', label: 'Last click', logo: 'triple_whale', send: 'fullLastClick', revenue: 'revenue', purchases: 'purchases', tw: true,
    use: 'Which ads close: credit to the last click on any channel.' },
  { id: 'tw_linear', label: 'Linear', logo: 'triple_whale', send: 'linear', revenue: 'revenue', purchases: 'purchases', tw: true,
    use: 'Credit split evenly across every click.' },
  /* model=platform: the server answers revenue / purchases with the platform's own count (hub.js MODELS), in the
     series and in every prev block too. Spend is the same under every model. logo null: the page draws the
     platform's own (modelLogo). */
  { id: 'platform', label: 'Platform', logo: null, send: 'platform', revenue: 'revenue', purchases: 'purchases', tw: false,
    use: 'The platform’s own count, as Ads Manager shows it.' },
];
export const DEFAULT_MODEL = 'tw_pixel';
export const modelOf = id => ATTRIBUTION_MODELS.find(m => m.id === id) || ATTRIBUTION_MODELS[0];
/** The model label as a page prints it on a platform's page: 'Meta' for the platform's own model there. */
export const modelLabel = (id, platform) => (id === 'platform' ? (SOURCES[platform] || { name: 'Platform' }).name : modelOf(id).label);
/** The logo id for a model on a platform's page: the platform's own logo for its own count. */
export const modelLogo = (id, platform) => (id === 'platform' ? (SOURCES[platform] ? platform : 'mixed') : modelOf(id).logo);
/** The models for a picker on a platform's page, with label and logo resolved. */
export const modelsOn = (platform, list = ATTRIBUTION_MODELS) => list.map(m => ({ ...m, label: modelLabel(m.id, platform), logo: modelLogo(m.id, platform) }));

/** The model in use for this person. */
export function attribution() {
  const v = settingNow('attribution', DEFAULT_MODEL);
  return ATTRIBUTION_MODELS.some(m => m.id === v) ? v : DEFAULT_MODEL;
}
/** Save it and fire lx:attribution. */
export function setAttribution(id) {
  const v = ATTRIBUTION_MODELS.some(m => m.id === id) ? id : DEFAULT_MODEL;
  saveSetting('attribution', v);
  if (typeof window !== 'undefined' && window.dispatchEvent) { try { window.dispatchEvent(new CustomEvent('lx:attribution', { detail: v })); } catch {} }
  return v;
}
/** The models a brand can use: the platform's own only when the brand has no Triple Whale. */
export function modelsFor(brand) {
  const c = brand && brand.connections;
  if (Array.isArray(c) && !c.includes('triple_whale')) return { models: ATTRIBUTION_MODELS.filter(m => !m.tw), why: 'No Triple Whale on this brand, so only the platform’s own count.' };
  return { models: ATTRIBUTION_MODELS.slice(), why: null };
}
