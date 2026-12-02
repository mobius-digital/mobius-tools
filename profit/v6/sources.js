/* Where a number came from, and the attribution models. ids are the keys for the logos in icons.js (official
   brand marks, ICONS.md). */

import { APP_NAME, OWN_ATTR_MODE } from './config.js';
import { settingNow, saveSetting } from './data.js';
import { session } from './session.js';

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

/* ---------- the source icon's tooltip (Cole 11-30, fix 5) ----------
   Every source icon says where its number comes from and how it is worked out, on hover and on keyboard focus.
   WHERE: one line per source. HOW: the metric's formula from the catalog (defs.js), passed in as `formula`. */
const WHERE = {
  shopify: 'From Shopify: the store’s own orders.',
  triple_whale: 'From Triple Whale: its store sync and pixel.',
  meta: 'From Meta Ads, as Meta reports it.',
  google: 'From Google Ads, as Google reports it.',
  tiktok: 'From TikTok Ads, as TikTok reports it.',
  amazon: 'From Amazon Ads, read through Triple Whale.',
  pinterest: 'From Pinterest Ads, read through Triple Whale.',
  snapchat: 'From Snapchat Ads.',
  youtube: 'From YouTube, through Google Ads.',
  klaviyo: 'From Klaviyo.',
  attentive: 'From Attentive.',
  google_analytics: 'From Google Analytics.',
  facebook: 'From Facebook.',
  instagram: 'From Instagram.',
  x: 'From X.',
  app: `Calculated by ${APP_NAME} from the numbers it reads.`,
  mixed: `All connected ad platforms plus custom ad spend, added up by ${APP_NAME}.`,
};
const PROPER = new Set(['Meta', 'Google', 'TikTok', 'Shopify', 'Amazon', 'Pinterest', 'Snapchat', 'YouTube', 'Klaviyo', 'Triple', 'Whale']);
/* 'New customer sales / Ad spend' -> 'new customer sales / ad spend'; names and all-caps words (MER, AOV) stay */
const lower = s => String(s).replace(/[A-Za-z]+/g, w => (PROPER.has(w) || w === w.toUpperCase() ? w : w.toLowerCase()));
/** sourceTip({ id, formula, note, name }): the tooltip text for a source icon.
      app with a formula: 'Calculated by <app>: new customer sales / ad spend'
      a vendor with a formula: 'From Shopify: the store’s own orders. Count of paid orders.'
    note (the source's own note) is added as its own sentence. Never empty. */
export function sourceTip({ id, formula, note, name } = {}) {
  const k = id && WHERE[id] ? id : 'app';
  let where = WHERE[k];
  if (!WHERE[id] && name) where = `From ${name}.`;
  const how = formula ? String(formula).trim().replace(/\.$/, '') : '';
  let s;
  if (k === 'app' && how) s = `Calculated by ${APP_NAME}: ${lower(how)}.`;
  else if (k === 'mixed') s = where;
  else s = how ? `${where} ${how.charAt(0).toUpperCase() + how.slice(1)}.` : where;
  /* a worked-out number's note only restates its formula ('Ad spend over New customers'): the formula says it */
  const n = note && !(k === 'app' && how) ? String(note).trim().replace(/\.$/, '') : '';
  if (n && !s.toLowerCase().includes(n.toLowerCase())) s += ` ${n.charAt(0).toUpperCase() + n.slice(1)}.`;
  return s;
}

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
  /* Our own tracking (own tracking PR 4: track/worker/src/models.js writes lc: rows beside Triple Whale's). Offered
     only for a brand whose data has lc: rows (brand.lc_from, the first day; GET /api/attr-source answers it), after
     the Triple Whale rows and before each platform's own number. Spend is the same under every model. */
  { id: 'lc_last', label: `${APP_NAME}, last click`, logo: 'app', send: 'lc:lastPlatformClick', revenue: 'revenue', purchases: 'purchases', tw: false, lc: true,
    use: 'Our own pixel and order join: credit to the last ad clicked on each platform, 30 days.' },
  { id: 'lc_first', label: `${APP_NAME}, first click`, logo: 'app', send: 'lc:fullFirstClick', revenue: 'revenue', purchases: 'purchases', tw: false, lc: true,
    use: 'Our own pixel and order join: credit to the first ad clicked, 30 days.' },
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
/** True for a model credited by a pixel (Triple Whale's or our own lc: rows), false for a platform's own count.
    Every "Triple Whale or the platform's own count" branch asks this, and creditSource below, never m.tw alone
    (review 2 of own tracking PR 4: an lc row has tw: false and must never read as the platform's own count). */
export const pixelModel = m => !!(m && (m.lc || m.tw));
/** The source of credited sales under a model: our own tracking, Triple Whale, or the platform's own count. */
export const creditSource = (m, platform, platformName) => (m && m.lc ? src('app', m.label) : m && m.tw ? src('triple_whale', m.label)
  : src(platform, `${platformName}’s own count`));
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
/** Our own (lc) rows show for a brand that has our own data (brand.lc_from). A client, or the team in "See as client", sees
    them only once the brand's attribution switch is on our own tracking (brand.attrSource = OWN_ATTR_MODE): before the cutover gates pass,
    the client's numbers stay Triple Whale's. role: the viewer's role (default: the session's). */
export function lcShown(brand, role = session().role) {
  if (!brand || !brand.lc_from) return false;
  return role !== 'client' || brand.attrSource === OWN_ATTR_MODE;
}
export function pickerModels(platform = null, brand = null) {
  const c = brand && Array.isArray(brand.connections) ? brand.connections : null;
  const noTw = !!c && !c.includes('triple_whale');
  const click = ATTRIBUTION_MODELS.filter(m => !m.legacy && !m.lc && m.id !== 'platform').map(m => ({ id: m.id, label: m.label, logo: m.logo, use: m.use,
    disabled: !m.send || noTw, note: !m.send ? 'Not connected' : noTw ? 'No Triple Whale on this brand' : null, help: modelHelp(m.id) }));
  /* Our own rows: lcShown (a brand with lc: data; for a client only once the brand is on our own tracking). */
  const lc = lcShown(brand) ? ATTRIBUTION_MODELS.filter(m => m.lc).map(m => ({ id: m.id, label: m.label, logo: m.logo, use: m.use, disabled: false, note: null, help: modelHelp(m.id) })) : [];
  const own = OWN_NUMBER_PLATFORMS.map(p => {
    const name = (SOURCES[p.id] || { name: p.id }).name;
    const linked = !c || c.includes(p.id);
    const help = modelHelp('platform', p.id);
    if (!p.reads || !linked) return { id: PLAT_PREFIX + p.id, label: name, logo: p.id, use: name + '’s own count.', disabled: true, note: 'Not connected', help: { best: help.best } };
    if (platform === p.id) return { id: 'platform', label: name, logo: p.id, use: name + '’s own count, as its ads manager shows it.', disabled: false, note: null, help };
    return { id: PLAT_PREFIX + p.id, label: name, logo: p.id, use: name + '’s own count.', disabled: true, note: 'On its own page', help };
  });
  return [...click, ...lc, ...own];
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
  /* Our own lc rows: lcShown (a brand with lc: data; for a client only on our own tracking), with or without Triple Whale (review R2-1). */
  const lcOk = m => !m.lc || lcShown(brand);
  if (Array.isArray(c) && !c.includes('triple_whale')) return { models: ATTRIBUTION_MODELS.filter(m => !m.tw && lcOk(m)), why: 'No Triple Whale on this brand, so only the platform’s own count.' };
  return { models: ATTRIBUTION_MODELS.filter(m => !m.legacy && lcOk(m)), why: null };
}

/* ---------- the attribution line and the picker's help (v7 only; the old look never calls these) ----------
   Northbeam keeps one always-visible line naming the model, the window and where the data came from; Triple Whale's
   picker says what each model is best for and when to use it. Both are words here; shell.js draws them.

   THE WINDOW, as the app actually counts (it has no window setting, and none is built):
     Triple Whale models  lifetime: tw_ad_attr is filled from Triple Whale's per order attribution (account-health
                          worker.js), which credits any earlier click with no cutoff, dated by the order day
                          (attrcompare.js reports it as tw_window: 'lifetime').
     Our own models       30 days of clicks: the lc: rows with no window suffix (attrcompare.js WINS, 30 = '').
     A platform's own     the platform's own attribution setting, as its ads manager has it; the app never reads or
                          changes it, so the line names it and does not guess a number. */

/** What each model is best for and when to use it, in plain words. Every model in ATTRIBUTION_MODELS has one. */
export const MODEL_HELP = {
  tw_first: { best: 'Seeing which ads bring new people in.', when: 'You are judging prospecting ads, the ones that start the journey.' },
  tw_pixel: { best: 'Day to day buying calls. The brand default.', when: 'You are deciding what to cut, keep or scale. It credits the last ad clicked on each platform.' },
  /* not connected: what it is, nothing else (the row's note says "Not connected" once; no window is guessed) */
  tw_triple: { best: 'One view that blends clicks with the pixel.' },
  tw_triple_views: { best: 'Counting ads people saw but did not click.' },
  platform: { best: 'Matching what {manager} shows.', when: 'You are checking a number against the platform. It can count more or fewer than Triple Whale, so never judge an ad on it alone.' },
  lc_last: { best: 'Our own tracking, the last ad clicked on each platform.', when: 'You are checking our tracking against Triple Whale before the switch.' },
  lc_first: { best: 'Our own tracking, the first ad clicked.', when: 'You are checking our tracking against Triple Whale on prospecting ads.' },
  tw_last: { best: 'The last click on any channel, email included.', when: 'You want the channel that closed the order, paid or not.' },
  tw_linear: { best: 'Sharing credit evenly across every click.', when: 'You want every ad on the path to get its part.' },
};
/* each platform's own tool, by its own name ('the window set in Google Ads', never "ads manager" for Google) */
const MANAGER = { meta: 'Meta Ads Manager', google: 'Google Ads', tiktok: 'TikTok Ads Manager', snapchat: 'Snapchat Ads Manager', youtube: 'Google Ads', pinterest: 'Pinterest Ads' };
const ownName = platform => (SOURCES[platform] || { name: 'The platform' }).name;
const possessive = n => n + '’s';
/* the platform model: its platform, or 'mixed' on a page with every platform (Home, All channels, Website, Sale day,
   Reports): the reads there send model=platform too, and each platform answers with its own count */
const ownFor = (id, platform) => (id === 'platform' ? platform || 'mixed' : ownOf(id));
/** The window a model's numbers use (see the note above). -> { label, tip } */
export function modelWindow(id, platform = null) {
  const own = ownFor(id, platform);
  const m = own ? null : modelOf(id);
  if (m && m.lc) return { label: '30 day click', tip: `${APP_NAME}’s own tracking counts clicks up to 30 days before the order.` };
  if (m && m.tw) return { label: 'Lifetime', tip: 'Triple Whale credits any earlier ad click, with no cutoff, on the day of the order. There is no window setting here.' };
  if (own === 'mixed') return { label: 'Each platform’s own setting', tip: `Each ad platform counts with the window set in its own tool (Meta Ads Manager, Google Ads, TikTok Ads Manager). ${APP_NAME} does not read or change them.` };
  const n = ownName(own);
  return { label: possessive(n) + ' own setting', tip: `${n} counts with the window set in ${MANAGER[own] || 'its own tool'}. ${APP_NAME} does not read or change it.` };
}
/** The help for a model id (platform_<id> and 'platform' read as that platform's own count). -> { best, when, window };
    a model with no read behind it (Not connected) carries only best. */
export function modelHelp(id, platform = null) {
  const own = ownFor(id, platform);
  const m = own ? null : modelOf(id);
  const h = MODEL_HELP[own ? 'platform' : m.id] || MODEL_HELP[DEFAULT_MODEL];
  const best = h.best.replace('{manager}', own === 'mixed' ? 'each platform’s own tool' : MANAGER[own] || 'the platform');
  if (m && !m.send) return { best };
  return { best, when: h.when, window: modelWindow(id, platform).label };
}
/** The model in plain words for the line: 'Triple Whale, last click', 'Meta’s own count', '<app>, last click'. */
export function modelPlain(id, platform = null) {
  const own = ownFor(id, platform);
  if (own === 'mixed') return 'Each platform’s own count';
  if (own) return possessive(ownName(own)) + ' own count';
  const m = modelOf(id);
  if (m.lc) return m.label;
  return 'Triple Whale, ' + (/^Triple/.test(m.label) ? m.label : m.label.charAt(0).toLowerCase() + m.label.slice(1));
}
/** The data source behind a model's credited numbers: { id, name }. */
export function modelSource(id, platform = null) {
  const own = ownFor(id, platform);
  if (own === 'mixed') return { id: 'mixed', name: 'Each ad platform' };
  if (own) return { id: SOURCES[own] ? own : 'mixed', name: ownName(own) };
  return modelOf(id).lc ? { id: 'app', name: APP_NAME } : { id: 'triple_whale', name: 'Triple Whale' };
}
/** A fixed line for a page that always counts with one model (Creators, Meetings, Products): fixedLine('tw_pixel'). */
export function fixedLine(id, platform = null) {
  const w = modelWindow(id, platform);
  return { model: modelPlain(id, platform), logo: modelLogo(id, platform), window: w.label, windowTip: w.tip, source: modelSource(id, platform) };
}
/** attrLineFor({ look, controls, attr, model, platform, sources, asOf }): the line over a page's numbers, or null.
      look      'v7' draws it; 'v6' (the old look) never does.
      controls  the page's controls: a page with the attribution picker shows numbers credited by the model in use.
      attr      the page module's attrLine: false (no credited numbers, e.g. Amazon is spend only) or a fixed model
                { model, logo, window, windowTip, source: { id, name } } for a page that counts one way (Channel overlap,
                Email and SMS). A fixed line has no Change.
      sources   the head's sources ([{ id, name, asOf }]): the credit source's asOf is the freshness, else asOf.
    -> { model, logo, window, windowTip, source: { id, name }, asOf, change } */
export function attrLineFor({ look, controls = [], attr = null, model = DEFAULT_MODEL, platform = null, sources = [], asOf = null } = {}) {
  if (look !== 'v7' || attr === false) return null;
  const fixed = attr && typeof attr === 'object' ? attr : null;
  if (!fixed && !(controls || []).includes('attribution')) return null;
  const at = id => { const s = (sources || []).find(x => x && x.id === id && x.asOf != null); return s ? s.asOf : null; };
  if (fixed) {
    const source = fixed.source || { id: 'triple_whale', name: 'Triple Whale' };
    return { model: fixed.model, logo: fixed.logo || source.id, window: fixed.window, windowTip: fixed.windowTip || null, source, asOf: at(source.id) ?? asOf ?? null, change: false };
  }
  /* the platform model on a page with every platform names each platform's own count: that is what its reads sent */
  const id = model;
  const w = modelWindow(id, platform);
  const source = modelSource(id, platform);
  return { model: modelPlain(id, platform), logo: modelLogo(id, platform) || source.id, window: w.label, windowTip: w.tip, source, asOf: at(source.id) ?? asOf ?? null, change: true };
}
