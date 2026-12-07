/* The one state object: who is signed in, their role, their brands, the brand on screen.
   session() -> { me, role, brands, brand, asClient, preview, counts, features }
   role: 'owner' | 'team' | 'client'. brand: the brand on screen, or null in the agency view.
   preview: { email, name } while the owner sees v6 as one client login (config.js preview), else null.
   can(session, what) is THE rights check every page uses before it draws a button that writes.
   brands: [{ id, slug, name, color, tz, currency, status, handsOff, connections: [sourceId] }] */

import { settingNow } from './data.js';
import { DEFAULT_TZ } from './window.js';
import { OWN_ATTR_MODE } from './config.js';

let S = { me: null, role: 'team', realRole: 'team', brands: [], brand: null, asClient: false, preview: null, counts: {}, features: {} };
const FNS = new Set();

export const slugOf = name => String(name || '').toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'brand';
const ALL_SOURCES = ['shopify', 'triple_whale', 'meta', 'google', 'tiktok', 'amazon', 'klaviyo', 'attentive'];
/* The worker's connection kinds that differ from a source id. */
const KIND_SOURCE = { google_ads: 'google', tiktok_ads: 'tiktok' };
/** connections as source ids. The real /api/brands sends objects { kind, status, ... } (kind google_ads for
    Google); fixtures may send plain strings. A disconnected row does not count. null when the record has none. */
export function connectionsOf(list) {
  if (!Array.isArray(list)) return null;
  const ids = list.map(c => {
    if (typeof c === 'string') return KIND_SOURCE[c] || c;
    if (!c || typeof c !== 'object' || String(c.status || '').toLowerCase() === 'disconnected') return null;
    return KIND_SOURCE[c.kind] || c.kind;
  }).filter(c => ALL_SOURCES.includes(c));
  return [...new Set(ids)];
}

/* Hands off when a brand never saved it: the server's own default list (profit/worker/src/handsoff.js
   HANDS_OFF_DEFAULT, copied here; tests/settings.mjs checks the two lists match). */
export const HANDS_OFF_DEFAULT = Object.freeze(['brand_dental_fresh', 'brand_veterinary_formula', 'brand_ice_and_gold']);
/* Sends off (audit 12-06): nothing goes to the client's channel. Its own per-brand flag, goals_json.sends_off, separate
   from hands off (Ice & Gold is hands off for buying only and still gets its reports). Default = the server's list
   (profit/worker/src/sendgate.js SENDS_OFF_DEFAULT, copied here; tests/approvals.mjs checks the two match). */
export const SENDS_OFF_DEFAULT = Object.freeze(['brand_dental_fresh', 'brand_veterinary_formula']);
const flagOf = v => (v === true || v === 1 || v === 'true' ? true : v === false || v === 0 || v === 'false' ? false : null);

/* the brand's goals object: /api/accounts sends it parsed (goals), /api/brands sends the row (goals_json) */
function goalsOf(b) {
  if (b.goals && typeof b.goals === 'object') return b.goals;
  try { const g = JSON.parse(b.goals_json || 'null'); return g && typeof g === 'object' ? g : {}; } catch { return {}; }
}

/** A brand record from /api/brands (or a client's me.client.brands) in the v6 shape. */
export function brandOf(b) {
  const id = b.id || b.act_id;
  /* Hands off: the brand record's own flag when the worker has one, else the server's default list (as the worker
     reads it), else this browser's setting (owner only sets it). */
  const flag = flagOf(b.hands_off ?? b.handsOff ?? goalsOf(b).hands_off);
  const sflag = flagOf(b.sends_off ?? b.sendsOff ?? goalsOf(b).sends_off);
  return {
    id, slug: b.slug || slugOf(b.name), name: b.name || id, color: b.color || null, tz: b.tz || DEFAULT_TZ, currency: b.currency || 'USD',
    status: b.status || 'active', handsOff: flag != null ? flag : HANDS_OFF_DEFAULT.includes(String(id)) || !!settingNow('handsOff:' + id, false),
    sendsOff: sflag != null ? sflag : SENDS_OFF_DEFAULT.includes(String(id)),
    connections: connectionsOf(b.connections),
    /* ad accounts per platform, { meta: [{ id, name }] }, when the record carries them (the Ads account picker) */
    accounts: b.accounts && typeof b.accounts === 'object' ? b.accounts : null,
    target_roas: b.target_roas ?? null, target_cpa: b.target_cpa ?? null, client_channel: b.client_channel ?? null,
    /* the first day of a joined web order in our own tracking (/api/brands lc_from, own tracking PR 5): the model picker
       offers our own model rows only when it is set */
    lc_from: b.lc_from || null,
    /* the brand's attribution switch (/api/brands attr_source): a client view shows our rows only when it is on our own tracking */
    attrSource: (b.attr_source ?? b.attrSource) === OWN_ATTR_MODE ? OWN_ATTR_MODE : 'tw',
  };
}

export function session() { return S; }
/** The signed-in person's name: the sign-in name, else the first part of the email with a capital ("cole@..." -> "Cole"). */
export function whoName(me) {
  const m = me || {};
  if (m.name) return String(m.name);
  const e = String(m.email || '').split('@')[0].split(/[._+-]/)[0];
  return e ? e[0].toUpperCase() + e.slice(1) : '';
}

const low = v => String(v == null ? '' : v).toLowerCase();
/** A view only teammate: /api/me says access: 'viewer' (older answers and fixtures: role viewer, viewer, read_only). */
export function viewOnly(s = S) {
  const me = (s && s.me) || {};
  return low(me.access) === 'viewer' || low(me.role) === 'viewer' || me.viewer === true || me.read_only === true || me.viewOnly === true;
}
/** May this person press a button that changes something? (2026-12-01 audit, ISO-2: one check instead of five copies.)
    what: 'write' (default) = the team and the owner; 'owner' = the owner only.
    Never a client, See as client (the flag or a client preview) or a view only teammate. The server refuses them too;
    this only keeps the button off their screen. */
export function can(s = S, what = 'write') {
  if (!s || s.asClient || s.preview || s.role === 'client') return false;
  if (s.role !== 'owner' && s.role !== 'team') return false;
  if (viewOnly(s)) return false;
  return what === 'owner' ? s.role === 'owner' : true;
}
/** Replace part of the state. me.role decides the role ('owner', 'client', else 'team'); "See as client" makes it 'client'. */
export function setSession(next = {}) {
  const me = next.me !== undefined ? next.me : S.me;
  const realRole = me ? (me.role === 'owner' ? 'owner' : me.role === 'client' ? 'client' : 'team') : S.realRole;
  const preview = next.preview !== undefined ? (next.preview || null) : S.preview;
  const asClient = preview ? true : next.asClient !== undefined ? !!next.asClient : S.asClient;
  const brands = next.brands ? next.brands.filter(Boolean).map(brandOf) : S.brands;
  let brand = next.brand !== undefined ? next.brand : S.brand;
  if (brand && typeof brand === 'string') brand = brands.find(b => b.id === brand || b.slug === brand) || null;
  if (brand && !brands.some(b => b.id === brand.id)) brand = null;
  S = { ...S, ...next, me, realRole, role: asClient && realRole !== 'client' ? 'client' : realRole, asClient, preview, brands, brand };
  FNS.forEach(fn => { try { fn(S); } catch {} });
  if (typeof window !== 'undefined' && window.dispatchEvent) { try { window.dispatchEvent(new CustomEvent('lx:session', { detail: S })); } catch {} }
  return S;
}
/** fn(session) after any change. Returns an unsubscribe. */
export function onSession(fn) { FNS.add(fn); return () => FNS.delete(fn); }
/* a hand-typed or shared link may spell the slug with hyphens or capitals (ice-and-gold, Ice_And_Gold): one form */
const slugKey = v => String(v == null ? '' : v).trim().toLowerCase().replace(/[-\s]+/g, '_');
export const brandBySlug = slug => S.brands.find(b => b.slug === slug || b.id === slug) || S.brands.find(b => slugKey(b.slug) === slugKey(slug) || slugKey(b.id) === slugKey(slug) || slugKey(b.id) === 'brand_' + slugKey(slug)) || null;
