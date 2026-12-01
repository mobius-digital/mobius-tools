/* The one state object: who is signed in, their role, their brands, the brand on screen.
   session() -> { me, role, brands, brand, asClient, counts, features }
   role: 'owner' | 'team' | 'client'. brand: the brand on screen, or null in the agency view.
   brands: [{ id, slug, name, color, tz, currency, status, handsOff, connections: [sourceId] }] */

import { settingNow } from './data.js';
import { DEFAULT_TZ } from './window.js';

let S = { me: null, role: 'team', realRole: 'team', brands: [], brand: null, asClient: false, counts: {}, features: {} };
const FNS = new Set();

export const slugOf = name => String(name || '').toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'brand';
const ALL_SOURCES = ['shopify', 'triple_whale', 'meta', 'google', 'tiktok', 'amazon', 'klaviyo'];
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

/* the brand's goals object: /api/accounts sends it parsed (goals), /api/brands sends the row (goals_json) */
function goalsOf(b) {
  if (b.goals && typeof b.goals === 'object') return b.goals;
  try { const g = JSON.parse(b.goals_json || 'null'); return g && typeof g === 'object' ? g : {}; } catch { return {}; }
}

/** A brand record from /api/brands (or a client's me.client.brands) in the v6 shape. */
export function brandOf(b) {
  const id = b.id || b.act_id;
  /* Hands off: the brand record's own flag when the worker has one, else this browser's setting (owner only sets it). */
  const flag = b.hands_off ?? b.handsOff ?? goalsOf(b).hands_off;
  return {
    id, slug: b.slug || slugOf(b.name), name: b.name || id, color: b.color || null, tz: b.tz || DEFAULT_TZ, currency: b.currency || 'USD',
    status: b.status || 'active', handsOff: flag != null ? !!flag : !!settingNow('handsOff:' + id, false),
    connections: connectionsOf(b.connections),
    /* ad accounts per platform, { meta: [{ id, name }] }, when the record carries them (the Ads account picker) */
    accounts: b.accounts && typeof b.accounts === 'object' ? b.accounts : null,
    target_roas: b.target_roas ?? null, target_cpa: b.target_cpa ?? null, client_channel: b.client_channel ?? null,
  };
}

export function session() { return S; }
/** Replace part of the state. me.role decides the role ('owner', 'client', else 'team'); "See as client" makes it 'client'. */
export function setSession(next = {}) {
  const me = next.me !== undefined ? next.me : S.me;
  const realRole = me ? (me.role === 'owner' ? 'owner' : me.role === 'client' ? 'client' : 'team') : S.realRole;
  const asClient = next.asClient !== undefined ? !!next.asClient : S.asClient;
  const brands = next.brands ? next.brands.filter(Boolean).map(brandOf) : S.brands;
  let brand = next.brand !== undefined ? next.brand : S.brand;
  if (brand && typeof brand === 'string') brand = brands.find(b => b.id === brand || b.slug === brand) || null;
  if (brand && !brands.some(b => b.id === brand.id)) brand = null;
  S = { ...S, ...next, me, realRole, role: asClient && realRole !== 'client' ? 'client' : realRole, asClient, brands, brand };
  FNS.forEach(fn => { try { fn(S); } catch {} });
  if (typeof window !== 'undefined' && window.dispatchEvent) { try { window.dispatchEvent(new CustomEvent('lx:session', { detail: S })); } catch {} }
  return S;
}
/** fn(session) after any change. Returns an unsubscribe. */
export function onSession(fn) { FNS.add(fn); return () => FNS.delete(fn); }
/* a hand-typed or shared link may spell the slug with hyphens or capitals (ice-and-gold, Ice_And_Gold): one form */
const slugKey = v => String(v == null ? '' : v).trim().toLowerCase().replace(/[-\s]+/g, '_');
export const brandBySlug = slug => S.brands.find(b => b.slug === slug || b.id === slug) || S.brands.find(b => slugKey(b.slug) === slugKey(slug) || slugKey(b.id) === slugKey(slug) || slugKey(b.id) === 'brand_' + slugKey(slug)) || null;
